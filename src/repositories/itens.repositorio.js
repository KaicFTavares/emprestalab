const { consultar } = require('../config/db');

/**
 * Colunas devolvidas ao cliente, com a disponibilidade calculada.
 *
 * "disponiveis_agora" pergunta: quantas unidades estão fisicamente no
 * laboratório neste momento? Por isso compara com CURRENT_DATE de forma
 * inclusiva na devolução prevista: um item que vence hoje ainda está com o
 * colega até ser devolvido. É uma pergunta diferente da RN04 (que olha um
 * período futuro) e essa distinção está documentada em docs/02-requisitos.md.
 */
const CAMPOS_ITEM = `
  i.id,
  i.nome,
  i.descricao,
  i.categoria_id,
  c.nome AS categoria,
  i.localizacao,
  i.quantidade_total,
  i.estado,
  i.ativo,
  GREATEST(
    i.quantidade_total - COALESCE((
      SELECT count(*)
        FROM emprestimos e
       WHERE e.item_id = i.id
         AND e.status IN ('APROVADO', 'RETIRADO')
         AND COALESCE(e.data_retirada, e.data_inicio_prevista) <= CURRENT_DATE
         AND e.data_prevista >= CURRENT_DATE
    ), 0),
    0
  )::int AS disponiveis_agora
`;

/**
 * Busca paginada com quatro filtros independentes.
 *
 * As condições usam o padrão "($n IS NULL OR ...)": quando o filtro não foi
 * informado, o parâmetro chega como NULL e a condição é ignorada. Assim uma
 * única consulta atende todas as combinações de filtro, sem concatenar SQL.
 *
 * count(*) OVER() devolve o total de linhas antes do LIMIT, evitando uma
 * segunda consulta só para contar.
 */
async function listar({ busca, categoriaId, localizacao, somenteDisponiveis, porPagina, deslocamento }) {
  const { rows } = await consultar(
    `WITH base AS (
        SELECT ${CAMPOS_ITEM}
          FROM itens i
          JOIN categorias c ON c.id = i.categoria_id
         WHERE i.ativo = TRUE
           AND ($1::text IS NULL OR i.nome ILIKE '%' || $1 || '%'
                OR COALESCE(i.descricao, '') ILIKE '%' || $1 || '%')
           AND ($2::int  IS NULL OR i.categoria_id = $2)
           AND ($3::text IS NULL OR i.localizacao = $3)
     )
     SELECT *, count(*) OVER() AS total
       FROM base
      WHERE ($4::boolean IS NULL OR (disponiveis_agora > 0) = $4)
      ORDER BY nome
      LIMIT $5 OFFSET $6`,
    [busca, categoriaId, localizacao, somenteDisponiveis, porPagina, deslocamento]
  );

  const total = rows[0] ? Number(rows[0].total) : 0;
  const itens = rows.map(({ total: _ignorado, ...item }) => item);

  return { itens, total };
}

async function buscarPorId(id) {
  const { rows } = await consultar(
    `SELECT ${CAMPOS_ITEM}
       FROM itens i
       JOIN categorias c ON c.id = i.categoria_id
      WHERE i.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

async function criar({ nome, descricao, categoriaId, localizacao, quantidadeTotal, estado }) {
  const { rows } = await consultar(
    `INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [nome, descricao, categoriaId, localizacao, quantidadeTotal, estado]
  );
  return buscarPorId(rows[0].id);
}

async function atualizar(id, { nome, descricao, categoriaId, localizacao, quantidadeTotal, estado }) {
  const { rowCount } = await consultar(
    `UPDATE itens
        SET nome = $2,
            descricao = $3,
            categoria_id = $4,
            localizacao = $5,
            quantidade_total = $6,
            estado = $7
      WHERE id = $1`,
    [id, nome, descricao, categoriaId, localizacao, quantidadeTotal, estado]
  );
  return rowCount === 0 ? null : buscarPorId(id);
}

/** Exclusão lógica (RN08): o item sai do catálogo, o histórico permanece. */
async function desativar(id) {
  const { rowCount } = await consultar(
    'UPDATE itens SET ativo = FALSE WHERE id = $1 AND ativo = TRUE',
    [id]
  );
  return rowCount > 0;
}

async function listarLocalizacoes() {
  const { rows } = await consultar(
    `SELECT DISTINCT localizacao
       FROM itens
      WHERE ativo = TRUE
      ORDER BY localizacao`
  );
  return rows.map((linha) => linha.localizacao);
}

/**
 * Conta unidades comprometidas em um período [inicio, fim).
 *
 * A regra é a da RN04: dois intervalos se sobrepõem quando o início de um é
 * anterior ao fim do outro E o fim é posterior ao início do outro.
 * A comparação é estrita para que uma devolução no dia 10 e uma retirada no
 * dia 10 não sejam tratadas como conflito (períodos que apenas se encostam).
 */
async function contarComprometidasNoPeriodo(itemId, inicio, fim) {
  const { rows } = await consultar(
    `SELECT count(*)::int AS comprometidas
       FROM emprestimos
      WHERE item_id = $1
        AND status IN ('APROVADO', 'RETIRADO')
        AND COALESCE(data_retirada, data_inicio_prevista) < $2
        AND data_prevista > $3`,
    [itemId, fim, inicio]
  );
  return rows[0].comprometidas;
}

/**
 * Períodos futuros já ocupados, agrupados por intervalo, para desenhar a
 * linha do tempo do item (RF16).
 *
 * As datas são convertidas com ::text de propósito: o driver "pg" devolve
 * colunas DATE como objetos Date com fuso horário, e a API precisa responder
 * sempre no formato "AAAA-MM-DD", igual ao que o formulário envia.
 */
async function listarPeriodosOcupados(itemId) {
  const { rows } = await consultar(
    `SELECT COALESCE(data_retirada, data_inicio_prevista)::text AS inicio,
            data_prevista::text AS fim,
            count(*)::int AS unidades
       FROM emprestimos
      WHERE item_id = $1
        AND status IN ('APROVADO', 'RETIRADO')
        AND data_prevista >= CURRENT_DATE
      GROUP BY 1, 2
      ORDER BY 1`,
    [itemId]
  );
  return rows;
}

/**
 * Procura a primeira data, a partir de `inicio`, em que o item tem pelo menos
 * uma unidade livre para um empréstimo de `dias` dias.
 *
 * generate_series cria as datas candidatas dentro do próprio banco: uma única
 * consulta resolve o problema, em vez de 60 idas e voltas entre Node e
 * PostgreSQL. O limite de 90 dias evita varredura sem fim.
 */
async function buscarProximaDataLivre(itemId, inicio, quantidadeTotal, dias = 7) {
  const { rows } = await consultar(
    `SELECT candidata::date AS data
       FROM generate_series($2::date, $2::date + 90, interval '1 day') AS candidata
      WHERE (
              SELECT count(*)
                FROM emprestimos e
               WHERE e.item_id = $1
                 AND e.status IN ('APROVADO', 'RETIRADO')
                 AND COALESCE(e.data_retirada, e.data_inicio_prevista) < candidata::date + $4::int
                 AND e.data_prevista > candidata::date
            ) < $3::int
      ORDER BY candidata
      LIMIT 1`,
    [itemId, inicio, quantidadeTotal, dias]
  );
  return rows[0]?.data ?? null;
}

/**
 * Listagem pública (vitrine), para visitantes que não têm conta.
 *
 * Aplica o princípio do menor privilégio: a vitrine só devolve o que é
 * público — nome, descrição, categoria, localização, quantidade e
 * disponibilidade. Nenhum dado de usuário,Loan ou histórico aparece aqui.
 */
async function listarPublico({ busca, categoriaId, localizacao, porPagina, deslocamento }) {
  const { rows } = await consultar(
    `WITH base AS (
        SELECT i.id,
               i.nome,
               i.descricao,
               c.nome AS categoria,
               i.localizacao,
               i.quantidade_total,
               GREATEST(
                 i.quantidade_total - COALESCE((
                   SELECT count(*)
                     FROM emprestimos e
                    WHERE e.item_id = i.id
                      AND e.status IN ('APROVADO', 'RETIRADO')
                      AND COALESCE(e.data_retirada, e.data_inicio_prevista) <= CURRENT_DATE
                      AND e.data_prevista >= CURRENT_DATE
                 ), 0),
                 0
               )::int AS disponiveis_agora
          FROM itens i
          JOIN categorias c ON c.id = i.categoria_id
         WHERE i.ativo = TRUE
           AND ($1::text IS NULL OR i.nome ILIKE '%' || $1 || '%'
                OR COALESCE(i.descricao, '') ILIKE '%' || $1 || '%')
           AND ($2::int  IS NULL OR c.id = $2)
           AND ($3::text IS NULL OR i.localizacao = $3)
     )
     SELECT *, count(*) OVER() AS total
       FROM base
      ORDER BY nome
      LIMIT $4 OFFSET $5`,
    [busca, categoriaId, localizacao, porPagina, deslocamento]
  );

  const total = rows[0] ? Number(rows[0].total) : 0;
  const itens = rows.map(({ total: _ignorado, ...item }) => item);

  return { itens, total };
}

module.exports = {
  listar,
  listarPublico,
  buscarPorId,
  criar,
  atualizar,
  desativar,
  listarLocalizacoes,
  contarComprometidasNoPeriodo,
  listarPeriodosOcupados,
  buscarProximaDataLivre,
};
