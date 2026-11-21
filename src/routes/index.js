const { Router } = require('express');
const rotasAutenticacao = require('./autenticacao.rotas');
const rotasCategorias = require('./categorias.rotas');
const rotasItens = require('./itens.rotas');
const rotasEmprestimos = require('./emprestimos.rotas');
const rotasNotificacoes = require('./notificacoes.rotas');
const rotasPublico = require('./publico.rotas');
const rotasPainel = require('./painel.rotas');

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
rotas.use('/emprestimos', rotasEmprestimos);
rotas.use('/notificacoes', rotasNotificacoes);
rotas.use('/publico', rotasPublico);
rotas.use('/painel', rotasPainel);

module.exports = rotas;
