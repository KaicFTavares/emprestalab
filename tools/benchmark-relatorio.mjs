/**
 * Gera o relatório Markdown do benchmark RNF01.
 *
 * A função recebe apenas o resultado já medido e devolve o texto. Assim o
 * runner HTTP permanece concentrado em benchmark.mjs e a formatação do
 * relatório pode ser reutilizada sem executar medições.
 */
export function gerarRelatorioMarkdown(resultado) {
  const {
    data,
    node,
    postgres,
    sistema,
    cpu,
    itens,
    filtros_distintos,
    aquecimentos,
    requisicoes_medidas,
    erros,
    latencia_ms,
    alvo_p95_ms,
  } = resultado;

  const veredito = latencia_ms.p95 < alvo_p95_ms && erros === 0
    ? '**APROVADO**'
    : '**REPROVADO**';

  return `# Benchmark RNF01 — GET /api/itens

> Medição local automatizada executada em ${data}.
> O resultado é uma evidência da implementação em desenvolvimento, não uma
> medição de produção.

## Resultado

| Métrica | Valor |
|---|---:|
| Itens no catálogo | ${itens} |
| Combinações de filtros | ${filtros_distintos} |
| Requisições de aquecimento | ${aquecimentos} |
| Requisições medidas | ${requisicoes_medidas} |
| Erros | ${erros} |
| p50 | ${latencia_ms.p50} ms |
| p95 | ${latencia_ms.p95} ms |
| p99 | ${latencia_ms.p99} ms |
| Meta (p95) | < ${alvo_p95_ms} ms |
| Resultado | ${veredito} |

## Ambiente

- Node.js: \`${node}\`
- PostgreSQL: \`${postgres}\`
- Sistema: \`${sistema}\`
- CPU: \`${cpu}\`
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
}
