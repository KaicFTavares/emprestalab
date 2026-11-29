'use strict';

const { consultar } = require('../config/db');

/**
 * Listagem pública (vitrine), para visitantes que não têm conta.
 *
 * Aplica o princípio do menor privilégio: a vitrine só devolve o que é
 * público — nome, descrição, categoria, localização, quantidade e
 * disponibilidade. Nenhum dado de usuário ou histórico aparece aqui.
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

module.exports = { listarPublico };
