const QRCode = require('qrcode');
const servico = require('../services/itens.servico');
const { lerPaginacao, montarPaginacao } = require('../utils/paginacao');
const { ErroHttp } = require('../utils/erros');
const { inteiroPositivo } = require('../utils/validacao');

function lerId(req) {
  const id = inteiroPositivo(req.params.id);
  if (!id) throw new ErroHttp(400, 'Identificador inválido. Volte ao catálogo e tente novamente.');
  return id;
}

async function listar(req, res) {
  const paginacao = lerPaginacao(req.query);
  const { itens, total } = await servico.listar(req.query, paginacao);

  return res.json({
    dados: itens,
    paginacao: montarPaginacao({ ...paginacao, total }),
  });
}

async function detalhar(req, res) {
  const item = await servico.detalhar(lerId(req));
  return res.json({ dados: item });
}

async function disponibilidade(req, res) {
  const { inicio, fim } = req.query;
  const resultado = await servico.consultarDisponibilidade(lerId(req), inicio, fim);
  return res.json({ dados: resultado });
}

async function localizacoes(req, res) {
  const lista = await servico.listarLocalizacoes();
  return res.json({ dados: lista });
}

/**
 * Gera o QR code do item apontando para a página de detalhe.
 * A URL é montada a partir da requisição, então funciona tanto em localhost
 * quanto em um servidor na rede do laboratório (útil para imprimir etiquetas).
 */
async function qrcode(req, res) {
  const id = lerId(req);
  const item = await servico.detalhar(id);

  const url = `${req.protocol}://${req.get('host')}/item.html?id=${item.id}`;
  const imagem = await QRCode.toBuffer(url, {
    type: 'png',
    width: 300,
    margin: 2,
    errorCorrectionLevel: 'M',
  });

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.send(imagem);
}

async function criar(req, res) {
  const item = await servico.criar(req.body ?? {});
  return res.status(201).json({ dados: item });
}

async function atualizar(req, res) {
  const item = await servico.atualizar(lerId(req), req.body ?? {});
  return res.json({ dados: item });
}

async function desativar(req, res) {
  await servico.desativar(lerId(req));
  return res.status(204).end();
}

module.exports = {
  listar,
  detalhar,
  disponibilidade,
  localizacoes,
  qrcode,
  criar,
  atualizar,
  desativar,
};
