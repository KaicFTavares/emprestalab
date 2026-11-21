const emprestimos = require('../repositories/emprestimos.repositorio');
const itens = require('../repositories/itens.repositorio');
const notificacoes = require('./notificacoes.servico');
const { ErroHttp } = require('../utils/erros');
const { ehDataISO, hojeISO, somarDias, inteiroPositivo } = require('../utils/validacao');

/** RN05: prazo padrão de 7 dias corridos a partir da retirada. */
const PRAZO_PADRAO_DIAS = 7;

const ESTADOS_DEVOLUCAO = ['NOVO', 'BOM', 'REGULAR', 'RUIM'];

/**
 * Dicionário de transições da máquina de estados (docs/03-api.md, seção 5.1).
 * Cada transição lista o status atual exigido e o próximo status.
 */
const TRANSICOES = {
  aprovar: { de: 'SOLICITADO', para: 'APROVADO' },
  recusar: { de: 'SOLICITADO', para: 'RECUSADO' },
  retirar: { de: 'APROVADO', para: 'RETIRADO' },
  devolver: { de: 'RETIRADO', para: 'DEVOLVIDO' },
  cancelar: { de: ['SOLICITADO', 'APROVADO'], para: 'CANCELADO' },
};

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
      `Você já tem uma solicitação ativa deste item. Aguarde a resposta do administrador ou cancele a solicitação existente.`,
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

  await emprestimos.mudarStatus(id, { status: 'RECUSADO', aprovadorId: admin.id, observacao: texto });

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

  await emprestimos.mudarStatus(id, { status: 'RETIRADO', aprovadorId: admin.id, dataRetirada: hojeISO() });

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

  // RN13: estado diferente de "bom" exige descrição da ocorrência.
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
  aprovar,
  recusar,
  retirar,
  devolver,
  cancelar,
  listarMeus,
  listar,
  PRAZO_PADRAO_DIAS,
};
