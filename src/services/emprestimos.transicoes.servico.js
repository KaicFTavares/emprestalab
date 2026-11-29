'use strict';

const emprestimos = require('../repositories/emprestimos.repositorio');
const itens = require('../repositories/itens.repositorio');
const notificacoes = require('./notificacoes.servico');
const { calcularDisponibilidade } = require('./emprestimos.disponibilidade.servico');
const { ErroHttp } = require('../utils/erros');
const { hojeISO } = require('../utils/validacao');

/** Dicionário de transições da máquina de estados (docs/03-api.md, seção 5.1). */
const TRANSICOES = {
  aprovar: { de: 'SOLICITADO', para: 'APROVADO' },
  recusar: { de: 'SOLICITADO', para: 'RECUSADO' },
  retirar: { de: 'APROVADO', para: 'RETIRADO' },
  devolver: { de: 'RETIRADO', para: 'DEVOLVIDO' },
  cancelar: { de: ['SOLICITADO', 'APROVADO'], para: 'CANCELADO' },
};

const ESTADOS_DEVOLUCAO = ['NOVO', 'BOM', 'REGULAR', 'RUIM'];

/** Garante que a transição pedida é válida para o status atual do registro. */
function checarTransicao(emprestimo, acao) {
  const transicao = TRANSICOES[acao];
  const exigidos = Array.isArray(transicao.de) ? transicao.de : [transicao.de];

  if (!exigidos.includes(emprestimo.status)) {
    throw new ErroHttp(
      409,
      `Esta ação não vale para um empréstimo com status ${emprestimo.status}. O registro precisa estar como ${exigidos.join(' ou ')}.`,
      { status_atual: emprestimo.status, status_esperado: exigidos }
    );
  }

  return transicao;
}

/** Aprova a solicitação, revalidando a RN04 no momento da aprovação. */
async function aprovar(id, admin) {
  const emprestimo = await emprestimos.buscarPorId(id);
  if (!emprestimo) throw new ErroHttp(404, 'Empréstimo não encontrado.');
  checarTransicao(emprestimo, 'aprovar');

  const item = await itens.buscarPorId(emprestimo.item_id);
  const { disponiveis } = await calcularDisponibilidade(
    item,
    emprestimo.data_inicio_prevista,
    emprestimo.data_prevista
  );

  if (disponiveis <= 0) {
    throw new ErroHttp(
      409,
      'Não há mais unidades livres deste item no período pedido. Recuse a solicitação ou recoloque o item em outra data.',
      { item: emprestimo.item_nome }
    );
  }

  await emprestimos.mudarStatus(id, { status: 'APROVADO', aprovadorId: admin.id });
  await notificacoes.notificar({
    usuarioId: emprestimo.usuario_id,
    emprestimoId: id,
    tipo: 'APROVACAO',
    mensagem: `Sua solicitação do item ${emprestimo.item_nome} foi aprovada. Retire a partir de ${emprestimo.data_inicio_prevista}.`,
  });

  return emprestimos.buscarPorId(id);
}

/** Recusa a solicitação. O motivo é obrigatório (RN12). */
async function recusar(id, admin, motivo) {
  const emprestimo = await emprestimos.buscarPorId(id);
  if (!emprestimo) throw new ErroHttp(404, 'Empréstimo não encontrado.');
  checarTransicao(emprestimo, 'recusar');

  const texto = String(motivo ?? '').trim();
  if (texto.length < 5) {
    throw new ErroHttp(
      400,
      'Informe o motivo da recusa, com pelo menos 5 caracteres, para que o aluno saiba o que fazer.',
      { campos: ['motivo'] }
    );
  }

  await emprestimos.mudarStatus(id, {
    status: 'RECUSADO',
    aprovadorId: admin.id,
    observacao: texto,
  });
  await notificacoes.notificar({
    usuarioId: emprestimo.usuario_id,
    emprestimoId: id,
    tipo: 'RECUSA',
    mensagem: `Sua solicitação do item ${emprestimo.item_nome} foi recusada: ${texto}`,
  });

  return emprestimos.buscarPorId(id);
}

/** Registra a retirada: o item sai do laboratório de fato. */
async function retirar(id, admin) {
  const emprestimo = await emprestimos.buscarPorId(id);
  if (!emprestimo) throw new ErroHttp(404, 'Empréstimo não encontrado.');
  checarTransicao(emprestimo, 'retirar');

  await emprestimos.mudarStatus(id, {
    status: 'RETIRADO',
    aprovadorId: admin.id,
    dataRetirada: hojeISO(),
  });
  await notificacoes.notificar({
    usuarioId: emprestimo.usuario_id,
    emprestimoId: id,
    tipo: 'RETIRADA',
    mensagem: `A retirada do item ${emprestimo.item_nome} foi registrada. Devolva até ${emprestimo.data_prevista}.`,
  });

  return emprestimos.buscarPorId(id);
}

/** Registra a devolução com o estado de conservação (RN07 e RN13). */
async function devolver(id, admin, corpo) {
  const emprestimo = await emprestimos.buscarPorId(id);
  if (!emprestimo) throw new ErroHttp(404, 'Empréstimo não encontrado.');
  checarTransicao(emprestimo, 'devolver');

  const estado = String(corpo?.estado ?? '').trim().toUpperCase();
  if (!ESTADOS_DEVOLUCAO.includes(estado)) {
    throw new ErroHttp(
      400,
      `Informe o estado do item na devolução. Use um destes valores: ${ESTADOS_DEVOLUCAO.join(', ')}.`,
      { campos: ['estado'] }
    );
  }

  const observacao = String(corpo?.observacao ?? '').trim();
  if (estado !== 'BOM' && observacao.length < 5) {
    throw new ErroHttp(
      400,
      'Como o item não voltou em boas condições, descreva a ocorrência (pelo menos 5 caracteres).',
      { campos: ['observacao'] }
    );
  }

  await emprestimos.mudarStatus(id, {
    status: 'DEVOLVIDO',
    aprovadorId: admin.id,
    dataDevolucao: hojeISO(),
    estadoDevolucao: estado,
    observacao: observacao || null,
  });
  await notificacoes.notificar({
    usuarioId: emprestimo.usuario_id,
    emprestimoId: id,
    tipo: 'DEVOLUCAO',
    mensagem: `A devolução do item ${emprestimo.item_nome} foi registrada. Obrigado!`,
  });

  return emprestimos.buscarPorId(id);
}

/** O aluno cancela a própria solicitação, antes da retirada. */
async function cancelar(id, usuario) {
  const emprestimo = await emprestimos.buscarPorId(id);
  if (!emprestimo) throw new ErroHttp(404, 'Empréstimo não encontrado.');

  if (emprestimo.usuario_id !== usuario.id && usuario.perfil !== 'ADMIN') {
    throw new ErroHttp(403, 'Você só pode cancelar os próprios pedidos.');
  }

  checarTransicao(emprestimo, 'cancelar');
  await emprestimos.mudarStatus(id, { status: 'CANCELADO' });
  await notificacoes.notificarAdmins({
    emprestimoId: id,
    tipo: 'CANCELAMENTO',
    mensagem: `${usuario.nome} cancelou a solicitação do item ${emprestimo.item_nome}.`,
  });

  return emprestimos.buscarPorId(id);
}

module.exports = { aprovar, recusar, retirar, devolver, cancelar };
