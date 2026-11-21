#!/usr/bin/env node

/**
 * Benchmark do RNF01 — latência de GET /api/itens.
 *
 * O script cria um banco PostgreSQL temporário, popula 500 itens e mede 200
 * requisições autenticadas com 50 combinações de filtros. O banco de
 * desenvolvimento nunca é utilizado: o helper de ambiente redireciona a URL
 * para um banco cujo nome contém "test" e o remove no final.
 *
 * Uso:
 *   node tools/benchmark.mjs
 *
 * O resultado é impresso no terminal e gravado em docs/benchmark-rnf01.md.
 */

import { createRequire } from 'node:module';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import { performance } from 'node:perf_hooks';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// O ambiente de teste precisa ser configurado antes de carregar a aplicação.
require(path.join(raiz, 'tests/helpers/ambiente.js'));
const { app } = { app: require(path.join(raiz, 'src/app.js')) };
const { consultar } = require(path.join(raiz, 'src/config/db.js'));
const { prepararBanco, descartarBanco } = require(path.join(raiz, 'tests/helpers/banco.js'));

const ALVO_P95_MS = 500;
const TOTAL_REQUISICOES = 200;
const AQUECIMENTO = 20;
const TOTAL_ITENS = 500;

function percentil(valores, p) {
  const ordenados = [...valores].sort((a, b) => a - b);
  const indice = Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1);
  return ordenados[indice];
}

function arredondar(valor) {
  return Math.round(valor * 100) / 100;
}

async function popularBenchmark() {
  await consultar(
    `INSERT INTO categorias (nome, descricao)
     SELECT 'Benchmark ' || n, 'Categoria criada pelo benchmark'
       FROM generate_series(1, 5) AS n(n)
      WHERE NOT EXISTS (
        SELECT 1 FROM categorias WHERE categorias.nome = 'Benchmark ' || n
      )`
  );

  const { rows: categorias } = await consultar(
    `SELECT id, nome FROM categorias WHERE nome LIKE 'Benchmark %' ORDER BY nome`
  );
  if (categorias.length !== 5) throw new Error('Não foi possível preparar as cinco categorias.');

  const localizacoes = [
    'Benchmark Lab 1',
    'Benchmark Lab 2',
    'Benchmark Lab 3',
    'Benchmark Lab 4',
    'Benchmark Lab 5',
  ];

  await consultar(
    `INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado)
     SELECT 'Benchmark Item ' || lpad(n::text, 3, '0'),
            'Item sintético para medir a latência do catálogo',
            c.id,
            (ARRAY[$1::text, $2::text, $3::text, $4::text, $5::text])[((n - 1) / 5) % 5 + 1],
            CASE WHEN n <= 100 THEN 1 ELSE 10 END,
            'BOM'
       FROM generate_series(1, $6::int) AS n(n)
       JOIN categorias c ON c.nome = 'Benchmark ' || (((n - 1) % 5) + 1)::text
      WHERE NOT EXISTS (SELECT 1 FROM itens WHERE itens.nome = 'Benchmark Item ' || lpad(n::text, 3, '0'))`,
    [...localizacoes, TOTAL_ITENS]
  );

  // Metade dos itens fica ocupada para que os filtros true/false retornem
  // conjuntos não vazios e o cálculo de disponibilidade seja exercitado.
  const { rows: admins } = await consultar(
    `SELECT id FROM usuarios WHERE perfil = 'ADMIN' ORDER BY id LIMIT 1`
  );
  if (admins.length !== 1) throw new Error('O seed precisa conter um administrador.');

  await consultar(
    `INSERT INTO emprestimos
       (usuario_id, item_id, aprovador_id, data_solicitacao,
        data_inicio_prevista, data_prevista, status)
     SELECT $1, i.id, $1, CURRENT_DATE, CURRENT_DATE, CURRENT_DATE + 7, 'APROVADO'
       FROM (SELECT id FROM itens WHERE nome LIKE 'Benchmark Item %' ORDER BY id LIMIT 100) i`,
    [admins[0].id]
  );

  return { categorias, localizacoes };
}

async function login(base) {
  const resposta = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: 'admin@emprestalab.test', senha: 'Admin@2026' }),
  });

  if (!resposta.ok) throw new Error(`Login do benchmark falhou: ${resposta.status}`);
  const cookie = resposta.headers.get('set-cookie');
  if (!cookie) throw new Error('O servidor não emitiu o cookie de sessão.');
  return cookie.split(';')[0];
}

function montarFiltros(categorias, localizacoes) {
  const filtros = [];
  for (const categoria of categorias) {
    for (const localizacao of localizacoes) {
      for (const disponivel of ['true', 'false']) {
        filtros.push({
          categoria_id: categoria.id,
          localizacao,
          disponivel,
        });
      }
    }
  }
  return filtros;
}

async function medir(base, cookie, filtros) {
  const tempos = [];
  let erros = 0;

  const requisitar = async (filtro, registrar = true) => {
    const parametros = new URLSearchParams({
      pagina: '1',
      por_pagina: '12',
      categoria_id: String(filtro.categoria_id),
      localizacao: filtro.localizacao,
      disponivel: filtro.disponivel,
    });

    const inicio = performance.now();
    const resposta = await fetch(`${base}/api/itens?${parametros}`, {
      headers: { Accept: 'application/json', Cookie: cookie },
    });
    await resposta.arrayBuffer();
    const duracao = performance.now() - inicio;

    if (!resposta.ok) {
      if (registrar) erros += 1;
    } else if (registrar) {
      tempos.push(duracao);
    }
  };

  for (let i = 0; i < AQUECIMENTO; i += 1) {
    await requisitar(filtros[i % filtros.length], false);
  }

  for (let i = 0; i < TOTAL_REQUISICOES; i += 1) {
    await requisitar(filtros[i % filtros.length], true);
  }

  return { tempos, erros };
}

async function main() {
  await prepararBanco();
  const servidor = app.listen(0, '127.0.0.1');
  await once(servidor, 'listening');

  try {
    const { categorias, localizacoes } = await popularBenchmark();
    const base = `http://127.0.0.1:${servidor.address().port}`;
    const cookie = await login(base);
    const filtros = montarFiltros(categorias, localizacoes);
    const { tempos, erros } = await medir(base, cookie, filtros);

    const { rows: versaoPostgres } = await consultar('SELECT version() AS versao');
    const p50 = percentil(tempos, 50);
    const p95 = percentil(tempos, 95);
    const p99 = percentil(tempos, 99);
    const passou = p95 < ALVO_P95_MS && erros === 0;

    const resultado = {
      data: new Date().toISOString(),
      node: process.version,
      postgres: versaoPostgres[0].versao,
      sistema: `${os.type()} ${os.release()}`,
      cpu: os.cpus()[0]?.model || 'desconhecida',
      itens: TOTAL_ITENS,
      filtros_distintos: filtros.length,
      aquecimentos: AQUECIMENTO,
      requisicoes_medidas: tempos.length,
      erros,
      latencia_ms: {
        p50: arredondar(p50),
        p95: arredondar(p95),
        p99: arredondar(p99),
      },
      alvo_p95_ms: ALVO_P95_MS,
      passou,
    };

    const markdown = `# Benchmark RNF01 — GET /api/itens

> Medição local automatizada executada em ${resultado.data}.
> O resultado é uma evidência da implementação em desenvolvimento, não uma
> medição de produção.

## Resultado

| Métrica | Valor |
|---|---:|
| Itens no catálogo | ${resultado.itens} |
| Combinações de filtros | ${resultado.filtros_distintos} |
| Requisições de aquecimento | ${resultado.aquecimentos} |
| Requisições medidas | ${resultado.requisicoes_medidas} |
| Erros | ${resultado.erros} |
| p50 | ${resultado.latencia_ms.p50} ms |
| p95 | ${resultado.latencia_ms.p95} ms |
| p99 | ${resultado.latencia_ms.p99} ms |
| Meta (p95) | < ${resultado.alvo_p95_ms} ms |
| Resultado | ${passou ? '**APROVADO**' : '**REPROVADO**'} |

## Ambiente

- Node.js: \`${resultado.node}\`
- PostgreSQL: \`${resultado.postgres}\`
- Sistema: \`${resultado.sistema}\`
- CPU: \`${resultado.cpu}\`
- Banco: PostgreSQL temporário isolado; o banco de desenvolvimento não foi alterado.

## Metodologia

O script cria 500 itens distribuídos em cinco categorias e cinco localizações.
Metade das unidades é comprometida por empréstimos aprovados, para que os
filtros de disponibilidade sejam exercitados. São 50 combinações de filtros
(categoria × localização × disponibilidade), 20 aquecimentos e 200 medições.
Cada amostra mede o tempo total da requisição HTTP, incluindo a resposta.
Os percentis usam o posto mais próximo: \`p95 = ordenado[ceil(0,95 × n) - 1]\`.

A medição local não inclui latência de rede, balanceamento ou produção em
nuvem. Ela verifica o objetivo de projeto declarado para a versão atual.
`;

    await writeFile(path.join(raiz, 'docs/benchmark-rnf01.md'), markdown, 'utf8');
    console.log(JSON.stringify(resultado, null, 2));
    console.log('\nRelatório gravado em docs/benchmark-rnf01.md');
    if (!passou) process.exitCode = 1;
  } finally {
    servidor.close();
    await once(servidor, 'close');
    await descartarBanco();
  }
}

main().catch(async (erro) => {
  console.error('Falha no benchmark:', erro);
  try {
    await descartarBanco();
  } catch {
    // A mensagem original já explica a causa principal.
  }
  process.exitCode = 1;
});
