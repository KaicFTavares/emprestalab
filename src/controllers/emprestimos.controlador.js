const servico = require('../services/emprestimos.servico');
const { lerPaginacao, montarPaginacao } = require('../utils/paginacao');
const { ErroHttp } = require('../utils/erros');
const { inteiroPositivo } = require('../utils/validacao');

function lerId(req) {
  const id = inteiroPositivo(req.params.id);
  if (!id) throw new ErroHttp(400, 'Identificador de empréstimo inválido.');
  return id;
}

async function solicitar(req, res) {
  const emprestimo = await servico.solicitar(req.session.usuario, req.body ?? {});
  return res.status(201).json({ dados: emprestimo });
}

async function meus(req, res) {
  const emprestimos = await servico.listarMeus(req.session.usuario.id);
  return res.json({ dados: emprestimos });
}

async function listar(req, res) {
  const paginacao = lerPaginacao(req.query);
  const { emprestimos, total } = await servico.listar(req.query, paginacao);

  return res.json({
    dados: emprestimos,
    paginacao: montarPaginacao({ ...paginacao, total }),
  });
}

async function aprovar(req, res) {
  const emprestimo = await servico.aprovar(lerId(req), req.session.usuario);
  return res.json({ dados: emprestimo });
}

async function recusar(req, res) {
  const emprestimo = await servico.recusar(lerId(req), req.session.usuario, req.body?.motivo);
  return res.json({ dados: emprestimo });
}

async function retirar(req, res) {
  const emprestimo = await servico.retirar(lerId(req), req.session.usuario);
  return res.json({ dados: emprestimo });
}

async function devolver(req, res) {
  const emprestimo = await servico.devolver(lerId(req), req.session.usuario, req.body ?? {});
  return res.json({ dados: emprestimo });
}

async function cancelar(req, res) {
  const emprestimo = await servico.cancelar(lerId(req), req.session.usuario);
  return res.json({ dados: emprestimo });
}

module.exports = { solicitar, meus, listar, aprovar, recusar, retirar, devolver, cancelar };
