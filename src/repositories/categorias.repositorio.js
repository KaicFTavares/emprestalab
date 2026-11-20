const { consultar } = require('../config/db');

/**
 * Lista categorias com a quantidade de itens ativos em cada uma.
 * A contagem é feita com subconsulta para não multiplicar linhas por item.
 */
async function listar() {
  const { rows } = await consultar(
    `SELECT c.id,
            c.nome,
            c.descricao,
            (SELECT count(*) FROM itens i WHERE i.categoria_id = c.id AND i.ativo = TRUE)::int AS total_itens
       FROM categorias c
      ORDER BY c.nome`
  );
  return rows;
}

async function buscarPorId(id) {
  const { rows } = await consultar(
    'SELECT id, nome, descricao FROM categorias WHERE id = $1',
    [id]
  );
  return rows[0] ?? null;
}

async function criar({ nome, descricao }) {
  const { rows } = await consultar(
    `INSERT INTO categorias (nome, descricao)
     VALUES ($1, $2)
     RETURNING id, nome, descricao`,
    [nome, descricao]
  );
  return rows[0];
}

async function atualizar(id, { nome, descricao }) {
  const { rows } = await consultar(
    `UPDATE categorias
        SET nome = $2, descricao = $3
      WHERE id = $1
      RETURNING id, nome, descricao`,
    [id, nome, descricao]
  );
  return rows[0] ?? null;
}

async function remover(id) {
  await consultar('DELETE FROM categorias WHERE id = $1', [id]);
}

async function contarItens(id) {
  const { rows } = await consultar(
    'SELECT count(*)::int AS total FROM itens WHERE categoria_id = $1',
    [id]
  );
  return rows[0].total;
}

module.exports = { listar, buscarPorId, criar, atualizar, remover, contarItens };
