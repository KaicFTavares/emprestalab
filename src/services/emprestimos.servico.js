'use strict';

const emprestimos = require('../repositories/emprestimos.repositorio');
const itens = require('../repositories/itens.repositorio');
const notificacoes = require('./notificacoes.servico');
const transicoes = require('./emprestimos.transicoes.servico');
const { calcularDisponibilidade } = require('./emprestimos.disponibilidade.servico');
const { ErroHttp } = require('../utils/erros');
const { ehDataISO, hojeISO, somarDias, inteiroPositivo } = require('../utils/validacao');

/** RN05: prazo padrão de 7 dias corridos a partir da retirada. */
const PRAZO_PADRAO_DIAS = 7;

/**
 * Cria a solicitação de empréstimo.
 *
 * As validações são feitas na ordem em que o usuário precisa saber: primeiro
 * os dados da requisição, depois o item, depois as regras de negócio.
 */
async function solicitar(usuario, corpo) {
  const itemId = inteiroPositivo(corpo?.item_id);
  if (!itemId) {
    throw new ErroHttp(400, 'Informe o item que deseja emprestar.', { campos: ['item_id'] });
  }

  const inicio = String(corpo?.data_inicio_prevista ?? '').trim();
  if (!ehDataISO(inicio)) {
    throw new ErroHttp(422, 'Informe a data de retirada no formato AAAA-MM-DD.', {
      campos: ['data_inicio_prevista'],
    });
  }
  if (inicio < hojeISO()) {
    throw new ErroHttp(
      422,
      `A data de retirada não pode ser no passado. A data de hoje é ${hojeISO()}.`,
      { campos: ['data_inicio_prevista'] }
    );
  }

  const item = await itens.buscarPorId(itemId);
  if (!item) throw new ErroHttp(404, 'Item não encontrado. Volte ao catálogo.');
  if (!item.ativo) {
    throw new ErroHttp(409, 'Este item foi desativado e não recebe novas solicitações.');
  }
  if (item.quantidade_total === 0) {
    throw new ErroHttp(409, 'Este item está sem unidades em condições de uso e não pode ser emprestado.');
  }

  // RN06: usuário em atraso não abre nova solicitação.
  const totalAtrasos = await emprestimos.contarAtrasosDoUsuario(usuario.id);
  if (totalAtrasos > 0) {
    const atrasos = await emprestimos.listarAtrasosDoUsuario(usuario.id);
    throw new ErroHttp(
      409,
      `Você tem ${totalAtrasos} empréstimo(s) em atraso. Devolva o item antes de solicitar outro.`,
      { emprestimos_em_atraso: atrasos }
    );
  }

  // RN11: não repetir solicitação viva para o mesmo item.
  const vivas = await emprestimos.contarSolicitacoesVivasDoItem(usuario.id, itemId);
  if (vivas > 0) {
    throw new ErroHttp(
      409,
      'Você já tem uma solicitação ativa deste item. Aguarde a resposta do administrador ou cancele a solicitação existente.',
      { solicitacoes_ativas: vivas }
    );
  }

  const previsa = somarDias(inicio, PRAZO_PADRAO_DIAS);

  // RN04: só aceita se houver unidade livre no período.
  const { comprometidas, disponiveis } = await calcularDisponibilidade(item, inicio, previsa);
  if (disponiveis <= 0) {
    const proxima = await itens.buscarProximaDataLivre(
      item.id,
      inicio,
      item.quantidade_total,
      PRAZO_PADRAO_DIAS
    );
    throw new ErroHttp(
      409,
      `Não há unidade disponível de ${inicio} a ${previsa}.${
        proxima ? ` A próxima data livre é ${proxima}.` : ''
      }`,
      { proxima_data_livre: proxima, comprometidas }
    );
  }

  const id = await emprestimos.criar({
    usuarioId: usuario.id,
    itemId: item.id,
    dataInicioPrevista: inicio,
    dataPrevista: previsa,
  });

  await notificacoes.notificarAdmins({
    emprestimoId: id,
    tipo: 'SOLICITACAO',
    mensagem: `${usuario.nome} solicitou o item ${item.nome} (retirada em ${inicio}).`,
  });

  return emprestimos.buscarPorId(id);
}

async function listarMeus(usuarioId) {
  return emprestimos.listarMeus(usuarioId);
}

async function listar(filtros, paginacao) {
  const status = String(filtros.status ?? '').trim().toUpperCase();
  return emprestimos.listar({
    status: status || null,
    porPagina: paginacao.porPagina,
    deslocamento: paginacao.deslocamento,
  });
}

module.exports = {
  solicitar,
  listarMeus,
  listar,
  PRAZO_PADRAO_DIAS,
  ...transicoes,
};
