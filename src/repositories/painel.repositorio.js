const { consultar } = require('../config/db');

/**
 * Consultas do painel de indicadores da coordenação.
 *
 * Cada indicador é uma agregação no próprio banco (COUNT, GROUP BY,
 * FILTER). O objetivo é responder, com números, as perguntas que hoje são
 * respondidas de memória: o que está emprestado, o que está atrasado e
 * quais itens o laboratório mais utiliza.
 */

/** Contadores da situação atual dos empréstimos. */
async function resumo() {
  const { rows } = await consultar(
    `SELECT
       count(*) FILTER (WHERE status = 'RETIRADO')::int                      AS ativos,
       count(*) FILTER (WHERE status = 'RETIRADO'
                          AND data_prevista < CURRENT_DATE)::int            AS atrasados,
       count(*) FILTER (WHERE status = 'SOLICITADO')::int                    AS solicitacoes_pendentes,
       count(*) FILTER (WHERE status = 'DEVOLVIDO'
                          AND data_devolucao >= date_trunc('month', CURRENT_DATE))::int AS devolvidos_no_mes,
       (SELECT count(*)::int FROM itens WHERE ativo = TRUE)                  AS itens_cadastrados,
       (SELECT count(*)::int FROM categorias)                                AS categorias,
       (SELECT count(*)::int FROM usuarios WHERE perfil = 'ALUNO')           AS alunos
     FROM emprestimos`
  );
  return rows[0];
}

/** Itens mais然大 usados, com a contagem de empréstimos. */
async function maisUsados(limite = 5) {
  const { rows } = await consultar(
    `SELECT i.id,
            i.nome,
            i.localizacao,
            count(e.id)::int AS emprestimos
       FROM itens i
       LEFT JOIN emprestimos e ON e.item_id = i.id
      GROUP BY i.id, i.nome, i.localizacao
     HAVING count(e.id) > 0
      ORDER BY emprestimos DESC, i.nome
      LIMIT $1`,
    [limite]
  );
  return rows;
}

/** Quantidade de empréstimos por localização do item. */
async function porLocalizacao() {
  const { rows } = await consultar(
    `SELECT i.localizacao,
            count(e.id)::int AS emprestimos,
            count(*) FILTER (WHERE e.status = 'RETIRADO')::int AS em_uso
       FROM emprestimos e
       JOIN itens i ON i.id = e.item_id
      GROUP BY i.localizacao
      ORDER BY emprestimos DESC, i.localizacao`
  );
  return rows;
}

/**
 * Empréstimos em atraso, com a quantidade de dias — é a lista que a
 * coordenação usa para cobrar a devolução.
 */
async function emprestimosAtrasados() {
  const { rows } = await consultar(
    `SELECT e.id,
            u.nome AS usuario_nome,
            u.email AS usuario_email,
            i.nome AS item_nome,
            i.localizacao,
            e.data_prevista::text AS data_prevista,
            (CURRENT_DATE - e.data_prevista) AS dias_atraso
       FROM emprestimos e
       JOIN usuarios u ON u.id = e.usuario_id
       JOIN itens i ON i.id = e.item_id
      WHERE e.status = 'RETIRADO'
        AND e.data_prevista < CURRENT_DATE
      ORDER BY e.data_prevista`
  );
  return rows;
}

module.exports = { resumo, maisUsados, porLocalizacao, emprestimosAtrasados };
