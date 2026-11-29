# Benchmark RNF01 — GET /api/itens

> Medição local automatizada executada em 2026-11-21T08:42:02.233Z.
> O resultado é uma evidência da implementação em desenvolvimento, não uma
> medição de produção.

## Resultado

| Métrica | Valor |
|---|---:|
| Itens no catálogo | 500 |
| Combinações de filtros | 50 |
| Requisições de aquecimento | 20 |
| Requisições medidas | 200 |
| Erros | 0 |
| p50 | 2.36 ms |
| p95 | 3.39 ms |
| p99 | 4.05 ms |
| Meta (p95) | < 500 ms |
| Resultado | **APROVADO** |

## Ambiente

- Node.js: `v24.21.0`
- PostgreSQL: `PostgreSQL 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1) on x86_64-pc-linux-gnu, compiled by gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0, 64-bit`
- Sistema: `Linux 7.2.6-76070206-generic`
- CPU: `13th Gen Intel(R) Core(TM) i5-13420H`
- Banco: PostgreSQL temporário isolado; o banco de desenvolvimento não foi alterado.

## Metodologia

O script cria 500 itens distribuídos em cinco categorias e cinco localizações.
Metade das unidades é comprometida por empréstimos aprovados, para que os
filtros de disponibilidade sejam exercitados. São 50 combinações de filtros
(categoria × localização × disponibilidade), 20 aquecimentos e 200 medições.
Cada amostra mede o tempo total da requisição HTTP, incluindo a resposta.
Os percentis usam o posto mais próximo: `p95 = ordenado[ceil(0,95 × n) - 1]`.

A medição local não inclui latência de rede, balanceamento ou produção em
nuvem. Ela verifica o objetivo de projeto declarado para a versão atual.
