const servico = require('../services/categorias.servico');

async function listar(req, res) {
  const categorias = await servico.listar();
  return res.json({ dados: categorias });
}

async function criar(req, res) {
  const categoria = await servico.criar(req.body ?? {});
  return res.status(201).json({ dados: categoria });
}

async function atualizar(req, res) {
  const categoria = await servico.atualizar(Number(req.params.id), req.body ?? {});
  return res.json({ dados: categoria });
}

async function remover(req, res) {
  await servico.remover(Number(req.params.id));
  return res.status(204).end();
}

module.exports = { listar, criar, atualizar, remover };
