const servico = require('../services/notificacoes.servico');
const { ErroHttp } = require('../utils/erros');
const { inteiroPositivo } = require('../utils/validacao');

async function listar(req, res) {
  const resultado = await servico.listar(req.session.usuario.id);
  return res.json({ dados: resultado.notificacoes, nao_lidas: resultado.nao_lidas });
}

async function marcarLida(req, res) {
  const id = inteiroPositivo(req.params.id);
  if (!id) throw new ErroHttp(400, 'Identificador de notificação inválido.');

  await servico.marcarLida(id, req.session.usuario.id);
  return res.status(204).end();
}

async function marcarTodasLidas(req, res) {
  const total = await servico.marcarTodasLidas(req.session.usuario.id);
  return res.json({ dados: { marcadas: total } });
}

module.exports = { listar, marcarLida, marcarTodasLidas };
