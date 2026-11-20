const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const { pool } = require('./db');
const { segredoSessao, emProducao } = require('./ambiente');

const OITO_HORAS = 8 * 60 * 60 * 1000;

/**
 * Sessão no servidor, guardada no PostgreSQL (tabela "sessoes", criada
 * automaticamente). Vantagens sobre guardar em memória:
 *   - a sessão sobrevive a um reinício do servidor (RNF08);
 *   - funciona mesmo se o processo for reiniciado durante a apresentação.
 *
 * O cookie carrega apenas o identificador da sessão, nunca a senha.
 * httpOnly impede leitura por JavaScript (proteção contra XSS) e
 * SameSite=Lax impede que outro site dispare POST autenticado (CSRF).
 */
function criarSessao() {
  return session({
    name: 'emprestalab.sid',
    secret: segredoSessao,
    store: new PgStore({ pool, tableName: 'sessoes', createTableIfMissing: true }),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: emProducao,
      maxAge: OITO_HORAS,
    },
  });
}

module.exports = { criarSessao };
