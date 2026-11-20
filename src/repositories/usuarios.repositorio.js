const { consultar } = require('../config/db');

// Colunas que podem ser devolvidas ao cliente. senha_hash NUNCA entra aqui.
const CAMPOS_PUBLICOS = 'id, nome, email, perfil, criado_em';

async function criar({ nome, email, senhaHash, perfil }) {
  const { rows } = await consultar(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES ($1, $2, $3, $4)
     RETURNING ${CAMPOS_PUBLICOS}`,
    [nome, email, senhaHash, perfil]
  );
  return rows[0];
}

/** Busca incluindo o hash, porque a autenticação precisa compará-lo. */
async function buscarPorEmail(email) {
  const { rows } = await consultar(
    `SELECT id, nome, email, senha_hash, perfil
       FROM usuarios
      WHERE email = $1`,
    [email]
  );
  return rows[0] ?? null;
}

async function buscarPorId(id) {
  const { rows } = await consultar(
    `SELECT ${CAMPOS_PUBLICOS} FROM usuarios WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

module.exports = { criar, buscarPorEmail, buscarPorId };
