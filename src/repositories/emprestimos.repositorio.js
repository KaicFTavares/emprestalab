const { consultar } = require('../config/db');

/**
 * Acesso aos empréstimos. As leituras usam a view vw_emprestimos, que já
 * entrega o atraso e os dias restantes calculados — assim a regra do atraso
 * existe em um único lugar no banco.
 */

const CAMPOS_EMPRESTIMO = `
  e.id,
  e.usuario_id,
  e.item_id,
  e.aprovador_id,
  e.status,
  e.data_solicitacao::text      AS data_solicitacao,
  e.data_inicio_prevista::text  AS data_inicio_prevista,
  e.data_retirada::text         AS data_retirada,
  e.data_prevista::text         AS data_prevista,
  e.data_devolucao::text        AS data_devolucao,
  e.estado_devolucao,
  e.observacao,
  i.nome AS item_nome,
  i.localizacao,
  u.nome AS usuario_nome
`;

async function criar({ usuarioId, itemId, dataInicioPrevista, dataPrevista }) {
  const { rows } = await consultar(
    `INSERT INTO emprestimos (usuario_id, item_id, data_inicio_prevista, data_prevista, status)
     VALUES ($1, $2, $3, $4, 'SOLICITADO')
     RETURNING id`,
    [usuarioId, itemId, dataInicioPrevista, dataPrevista]
  );
  return rows[0].id;
}

async function buscarPorId(id) {
  const { rows } = await consultar(
    `SELECT ${CAMPOS_EMPRESTIMO}
       FROM emprestimos e
       JOIN itens i ON i.id = e.item_id
       JOIN usuarios u ON u.id = e.usuario_id
      WHERE e.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

/** Histórico do próprio usuário, com os mais urgentes no topo. */
async function listarMeus(usuarioId) {
  const { rows } = await consultar(
    `SELECT * FROM vw_emprestimos
      WHERE usuario_id = $1
      ORDER BY
        CASE status
          WHEN 'RETIRADO' THEN 0
          WHEN 'SOLICITADO' THEN 1
          WHEN 'APROVADO' THEN 2
          ELSE 3
        END,
        data_prevista`,
    [usuarioId]
  );
  return rows;
}

/** Fila do administrador, com filtro opcional por status. */
async function listar({ status, porPagina, deslocamento }) {
  const { rows } = await consultar(
    `SELECT *, count(*) OVER() AS total
       FROM vw_emprestimos
      WHERE ($1::text IS NULL OR status = $1)
      ORDER BY id DESC
      LIMIT $2 OFFSET $3`,
    [status, porPagina, deslocamento]
  );

  const total = rows[0] ? Number(rows[0].total) : 0;
  const emprestimos = rows.map(({ total: _ignorado, ...emprestimo }) => emprestimo);

  return { emprestimos, total };
}

/**
 * Atualiza o registro numa transição de estado.
 *
 * O COALESCE em cada campo permite que a chamada envie apenas o que mudou:
 * aprovação preenche aprovador_id, devolução preenche data_devolucao e
 * estado_devolucao, e os demais campos permanecem como estavam.
 */
async function mudarStatus(
  id,
  { status, aprovadorId = null, dataRetirada = null, dataDevolucao = null, estadoDevolucao = null, observacao = null }
) {
  const { rows } = await consultar(
    `UPDATE emprestimos
        SET status            = $2,
            aprovador_id      = COALESCE($3, aprovador_id),
            data_retirada     = COALESCE($4, data_retirada),
            data_devolucao    = COALESCE($5, data_devolucao),
            estado_devolucao  = COALESCE($6, estado_devolucao),
            observacao        = COALESCE($7, observacao)
      WHERE id = $1
      RETURNING id`,
    [id, status, aprovadorId, dataRetirada, dataDevolucao, estadoDevolucao, observacao]
  );
  return rows[0] ?? null;
}

/** RN06: quantos empréstimos deste usuário estão vencidos e não devolvidos. */
async function contarAtrasosDoUsuario(usuarioId) {
  const { rows } = await consultar(
    `SELECT count(*)::int AS total
       FROM emprestimos
      WHERE usuario_id = $1
        AND status = 'RETIRADO'
        AND data_prevista < CURRENT_DATE`,
    [usuarioId]
  );
  return rows[0].total;
}

/** Detalhe dos atrasos, para a mensagem de bloqueio dizer o que está atrasado. */
async function listarAtrasosDoUsuario(usuarioId) {
  const { rows } = await consultar(
    `SELECT e.id, i.nome AS item_nome, e.data_prevista::text AS data_prevista,
            (CURRENT_DATE - e.data_prevista) AS dias_atraso
       FROM emprestimos e
       JOIN itens i ON i.id = e.item_id
      WHERE e.usuario_id = $1
        AND e.status = 'RETIRADO'
        AND e.data_prevista < CURRENT_DATE
      ORDER BY e.data_prevista`,
    [usuarioId]
  );
  return rows;
}

/** RN11: o aluno já tem solicitação viva deste mesmo item? */
async function contarSolicitacoesVivasDoItem(usuarioId, itemId) {
  const { rows } = await consultar(
    `SELECT count(*)::int AS total
       FROM emprestimos
      WHERE usuario_id = $1
        AND item_id = $2
        AND status IN ('SOLICITADO', 'APROVADO')`,
    [usuarioId, itemId]
  );
  return rows[0].total;
}

/**
 * Empréstimos que passaram do prazo e ainda não foram devolvidos, sem aviso
 * de atraso registrado. É o que alimenta a criação automática de notificações.
 */
async function listarAtrasosSemAviso() {
  const { rows } = await consultar(
    `SELECT e.id, e.usuario_id, i.nome AS item_nome,
            e.data_prevista::text AS data_prevista,
            (CURRENT_DATE - e.data_prevista) AS dias_atraso
       FROM emprestimos e
       JOIN itens i ON i.id = e.item_id
      WHERE e.status = 'RETIRADO'
        AND e.data_prevista < CURRENT_DATE
        AND NOT EXISTS (
          SELECT 1 FROM notificacoes n
           WHERE n.emprestimo_id = e.id AND n.tipo = 'ATRASO'
        )`,
    []
  );
  return rows;
}

module.exports = {
  criar,
  buscarPorId,
  listarMeus,
  listar,
  mudarStatus,
  contarAtrasosDoUsuario,
  listarAtrasosDoUsuario,
  contarSolicitacoesVivasDoItem,
  listarAtrasosSemAviso,
};
