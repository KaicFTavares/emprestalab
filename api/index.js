/**
 * Entrada serverless da Vercel.
 *
 * A aplicação Express é a mesma usada localmente; o arquivo apenas exporta o
 * app em vez de abrir uma porta. O `vercel.json` encaminha todas as rotas
 * (páginas estáticas e /api) para este handler, e o Express resolve o resto.
 */
const app = require('../src/app');

module.exports = app;
