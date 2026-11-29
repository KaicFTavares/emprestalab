const path = require('node:path');
const express = require('express');
const { criarSessao } = require('./config/sessao');
const rotas = require('./routes');
const { rotaNaoEncontrada, tratadorDeErros } = require('./middlewares/erros');

const app = express();

// Não anuncia o framework no cabeçalho de resposta (reduz informação exposta).
app.disable('x-powered-by');

// Atrás de um proxy (Vercel, Nginx, etc.) a conexão chega em HTTP e o proxy
// informa o protocolo real no cabeçalho X-Forwarded-Proto. Sem esta linha o
// Express considera a requisição insegura e o cookie de sessão "secure" nunca
// é gravado — o login responderia 200, mas o usuário voltaria deslogado.
app.set('trust proxy', 1);

// Limite pequeno: a aplicação não recebe arquivos, só JSON.
app.use(express.json({ limit: '100kb' }));

// Sessão antes das rotas: qualquer rota autenticada depende de req.session.
app.use(criarSessao());

// Arquivos estáticos (HTML, CSS, JS, imagens). A opção `extensions` permite
// acessar /login em vez de /login.html.
//
// HTML, CSS e JavaScript não são armazenados em cache. A aplicação é local e
// muda com frequência; entregar sempre a versão do disco evita que uma
// demonstração use um JavaScript antigo após uma atualização. Os demais
// arquivos podem aproveitar o cache padrão do Express.
app.use(
  express.static(path.join(__dirname, '..', 'public'), {
    extensions: ['html'],
    setHeaders(res, caminho) {
      if (/\.(?:html|css|js)$/.test(caminho)) {
        res.setHeader('Cache-Control', 'no-store');
      }
    },
  })
);

app.use('/api', rotas);

// 404 em JSON para qualquer rota de API não mapeada.
app.use(rotaNaoEncontrada);
app.use(tratadorDeErros);

module.exports = app;
