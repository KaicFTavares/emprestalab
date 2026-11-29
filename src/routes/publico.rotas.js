const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { lerPaginacao, montarPaginacao } = require('../utils/paginacao');
const itens = require('../repositories/itens-publico.repositorio');
const categorias = require('../repositories/categorias.repositorio');

/**
 * Vitrine pública (RF19): catálogo sem autenticação.
 *
 * Não exige sessão porque a ideia é permitir que qualquer pessoa descubra
 * o que existe no laboratório antes de criar conta. Os dados devolvidos são
 * apenas os públicos — ver listarPublico no repositório de itens.
 */
const rotas = Router();

rotas.get(
  '/itens',
  asyncHandler(async (req, res) => {
    const paginacao = lerPaginacao(req.query);
    const busca = String(req.query.busca ?? '').trim();
    const localizacao = String(req.query.localizacao ?? '').trim();

    const { itens: lista, total } = await itens.listarPublico({
      busca: busca || null,
      categoriaId: Number(req.query.categoria) || null,
      localizacao: localizacao || null,
      porPagina: paginacao.porPagina,
      deslocamento: paginacao.deslocamento,
    });

    res.json({ dados: lista, paginacao: montarPaginacao({ ...paginacao, total }) });
  })
);

rotas.get(
  '/categorias',
  asyncHandler(async (req, res) => {
    const lista = await categorias.listar();
    res.json({ dados: lista.map((c) => ({ id: c.id, nome: c.nome, total_itens: c.total_itens })) });
  })
);

module.exports = rotas;
