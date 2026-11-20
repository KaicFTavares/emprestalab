/**
 * Paginação simples e previsível.
 * A página nunca é menor que 1 e o tamanho nunca passa de 50 registros, para
 * que uma requisição não consiga pedir a tabela inteira de uma vez.
 */
const POR_PAGINA_PADRAO = 12;
const POR_PAGINA_MAXIMO = 50;

function lerPaginacao(query) {
  const pagina = Math.max(1, Number.parseInt(query.pagina, 10) || 1);
  const solicitado = Number.parseInt(query.por_pagina, 10) || POR_PAGINA_PADRAO;
  const porPagina = Math.min(Math.max(1, solicitado), POR_PAGINA_MAXIMO);

  return {
    pagina,
    porPagina,
    deslocamento: (pagina - 1) * porPagina,
  };
}

function montarPaginacao({ pagina, porPagina, total }) {
  return {
    pagina,
    por_pagina: porPagina,
    total,
    total_paginas: Math.max(1, Math.ceil(total / porPagina)),
  };
}

module.exports = { lerPaginacao, montarPaginacao };
