const { consultar } = require('../config/db');

// Colunas que podem ser devolvidas ao cliente. senha_hash NUNCA entra aqui.
const CAMPOS_PUBLICOS = 'id, nome, cpf, perfil, criado_em';

async function criar({ nome, cpf, senhaHash, perfil }) {
  const { rows } = await consultar(
    `INSERT INTO usuarios (nome, cpf, senha_hash, perfil)
     VALUES ($1, $2, $3, $4)
     RETURNING ${CAMPOS_PUBLICOS}`,
    [nome, cpf, senhaHash, perfil]
  );
  return rows[0];
}

/** Busca incluindo o hash, porque a autenticação precisa compará-lo. */
async function buscarPorCpf(cpf) {
  const { rows } = await consultar(
    `SELECT id, nome, cpf, senha_hash, perfil
       FROM usuarios
      WHERE cpf = $1`,
    [cpf]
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

module.exports = { criar, buscarPorCpf, buscarPorId };
