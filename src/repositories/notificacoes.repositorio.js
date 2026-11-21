const { consultar } = require('../config/db');

async function criar({ usuarioId, emprestimoId = null, tipo, mensagem }) {
  const { rows } = await consultar(
    `INSERT INTO notificacoes (usuario_id, emprestimo_id, tipo, mensagem)
     VALUES ($1, $2, $3, $4)
     RETURNING id, usuario_id, emprestimo_id, tipo, mensagem, lida, criado_em`,
    [usuarioId, emprestimoId, tipo, mensagem]
  );
  return rows[0];
}

/**
 * Cria a mesma notificação para todos os administradores em uma única
 * instrução (INSERT ... SELECT), em vez de um INSERT por administrador.
 */
async function criarParaAdmins({ emprestimoId, tipo, mensagem }) {
  const { rowCount } = await consultar(
    `INSERT INTO notificacoes (usuario_id, emprestimo_id, tipo, mensagem)
     SELECT id, $1, $2, $3
       FROM usuarios
      WHERE perfil = 'ADMIN'`,
    [emprestimoId, tipo, mensagem]
  );
  return rowCount;
}

async function listarPorUsuario(usuarioId, limite = 20) {
  const { rows } = await consultar(
    `SELECT id, emprestimo_id, tipo, mensagem, lida,
            criado_em AT TIME ZONE 'America/Manaus' AS criado_em
       FROM notificacoes
      WHERE usuario_id = $1
      ORDER BY criado_em DESC, id DESC
      LIMIT $2`,
    [usuarioId, limite]
  );
  return rows;
}

async function contarNaoLidas(usuarioId) {
  const { rows } = await consultar(
    `SELECT count(*)::int AS total
       FROM notificacoes
      WHERE usuario_id = $1 AND lida = FALSE`,
    [usuarioId]
  );
  return rows[0].total;
}

/** Só o dono da notificação pode marcá-la como lida. */
async function marcarLida(id, usuarioId) {
  const { rowCount } = await consultar(
    'UPDATE notificacoes SET lida = TRUE WHERE id = $1 AND usuario_id = $2',
    [id, usuarioId]
  );
  return rowCount > 0;
}

async function marcarTodasLidas(usuarioId) {
  const { rowCount } = await consultar(
    'UPDATE notificacoes SET lida = TRUE WHERE usuario_id = $1 AND lida = FALSE',
    [usuarioId]
  );
  return rowCount;
}

module.exports = {
  criar,
  criarParaAdmins,
  listarPorUsuario,
  contarNaoLidas,
  marcarLida,
  marcarTodasLidas,
};
