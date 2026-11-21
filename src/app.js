const path = require('node:path');
const express = require('express');
const { criarSessao } = require('./config/sessao');
const rotas = require('./routes');
const { rotaNaoEncontrada, tratadorDeErros } = require('./middlewares/erros');

const app = express();

// Não anuncia o framework no cabeçalho de resposta (reduz informação exposta).
app.disable('x-powered-by');

// Limite pequeno: a aplicação não recebe arquivos, só JSON.
app.use(express.json({ limit: '100kb' }));

// Sessão antes das rotas: qualquer rota autenticada depende de req.session.
app.use(criarSessao());

// Arquivos estáticos (HTML, CSS, JS, imagens). A opção `extensions` permite
// acessar /login em vez de /login.html.
//
// Não se define maxAge de propósito: durante o desenvolvimento é comum
// alterar o CSS e o navegador servir a versão antiga do cache. Sem cache
// fixo, o Express revalida o arquivo pelo ETag e o navegador baixa só o que
// mudou — o custo é irrelevante para uma aplicação local.
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

app.use('/api', rotas);

// 404 em JSON para qualquer rota de API não mapeada.
app.use(rotaNaoEncontrada);
app.use(tratadorDeErros);

module.exports = app;
