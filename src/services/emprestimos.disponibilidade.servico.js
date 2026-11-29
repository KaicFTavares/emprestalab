'use strict';

const itens = require('../repositories/itens.repositorio');

/**
 * RN04 — verifica se há unidade livre no período [inicio, previsa].
 * Retorna os números usados na mensagem de erro para o usuário.
 */
async function calcularDisponibilidade(item, inicio, previsa) {
  const comprometidas = await itens.contarComprometidasNoPeriodo(item.id, inicio, previsa);
  return {
    comprometidas,
    disponiveis: item.quantidade_total - comprometidas,
    quantidadeTotal: item.quantidade_total,
  };
}

module.exports = { calcularDisponibilidade };
