const { Router } = require('express');
const rotasAutenticacao = require('./autenticacao.rotas');
const rotasCategorias = require('./categorias.rotas');
const rotasItens = require('./itens.rotas');

/**
 * Ponto único de montagem das rotas da API.
 * Cada bloco de funcionalidade tem seu próprio arquivo de rotas, o que mantém
 * este arquivo legível e facilita localizar onde uma rota é definida.
 */
const rotas = Router();

rotas.get('/', (req, res) => {
  res.json({
    aplicacao: 'EmprestaLab',
    versao: '1.0.0',
    documentos: 'docs/03-api.md',
  });
});

rotas.use('/auth', rotasAutenticacao);
rotas.use('/categorias', rotasCategorias);
rotas.use('/itens', rotasItens);

// Próximos blocos: /emprestimos, /painel, /notificacoes e /publico.

module.exports = rotas;
