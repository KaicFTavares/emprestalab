const repositorio = require('../repositories/notificacoes.repositorio');
const emprestimos = require('../repositories/emprestimos.repositorio');
const { ErroHttp } = require('../utils/erros');

/** Avisa um usuário específico (o aluno de um empréstimo, por exemplo). */
async function notificar({ usuarioId, emprestimoId = null, tipo, mensagem }) {
  return repositorio.criar({ usuarioId, emprestimoId, tipo, mensagem });
}

/** Avisa todos os administradores de uma vez (nova solicitação, cancelamento). */
async function notificarAdmins({ emprestimoId, tipo, mensagem }) {
  return repositorio.criarParaAdmins({ emprestimoId, tipo, mensagem });
}

/**
 * Cria os avisos de atraso que ainda não existem.
 *
 * É idempotente: a consulta só traz empréstimos em atraso que NÃO possuem
 * uma notificação do tipo ATRASO. Assim a verificação pode rodar a cada
 * carregamento da página sem duplicar avisos.
 */
async function verificarAtrasos() {
  const pendentes = await emprestimos.listarAtrasosSemAviso();

  for (const emprestimo of pendentes) {
    await repositorio.criar({
      usuarioId: emprestimo.usuario_id,
      emprestimoId: emprestimo.id,
      tipo: 'ATRASO',
      mensagem: `A devolução do item ${emprestimo.item_nome} está atrasada há ${emprestimo.dias_atraso} dia(s).`,
    });
  }

  return pendentes.length;
}

async function listar(usuarioId) {
  // Antes de listar, garante que atrasos novos apareçam no sino.
  await verificarAtrasos();

  const [notificacoes, naoLidas] = await Promise.all([
    repositorio.listarPorUsuario(usuarioId),
    repositorio.contarNaoLidas(usuarioId),
  ]);

  return { notificacoes, nao_lidas: naoLidas };
}

async function marcarLida(id, usuarioId) {
  const ok = await repositorio.marcarLida(id, usuarioId);
  if (!ok) throw new ErroHttp(404, 'Notificação não encontrada.');
}

async function marcarTodasLidas(usuarioId) {
  return repositorio.marcarTodasLidas(usuarioId);
}

module.exports = { notificar, notificarAdmins, verificarAtrasos, listar, marcarLida, marcarTodasLidas };
