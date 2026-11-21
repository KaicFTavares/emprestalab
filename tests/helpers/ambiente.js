'use strict';

/**
 * Ambiente isolado dos testes.
 *
 * Os testes NÃO usam o banco de desenvolvimento. Quando TEST_DATABASE_URL
 * não é informado, cada processo cria um banco temporário chamado
 * "emprestalab_test_<pid>" e o remove ao terminar. Isso permite executar a
 * suíte com segurança mesmo com o servidor de demonstração rodando.
 */

const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const urlOriginal = process.env.DATABASE_URL;
if (!urlOriginal) {
  throw new Error('DATABASE_URL não configurada. Copie .env.example para .env antes de testar.');
}

const url = new URL(process.env.TEST_DATABASE_URL || urlOriginal);
const nomeBancoTeste = process.env.TEST_DATABASE_URL
  ? url.pathname.replace(/^\//, '')
  : `emprestalab_test_${process.pid}`;

if (!/^[a-z_][a-z0-9_]*$/.test(nomeBancoTeste)) {
  throw new Error(`Nome de banco de teste inválido: ${nomeBancoTeste}`);
}

if (!nomeBancoTeste.includes('test')) {
  throw new Error(
    'O banco de teste precisa ter "test" no nome para impedir apagamento acidental do banco de desenvolvimento.'
  );
}

url.pathname = `/${nomeBancoTeste}`;
url.search = '';
url.hash = '';

process.env.DATABASE_URL = url.toString();
process.env.SEGREDO_SESSAO =
  process.env.SEGREDO_SESSAO || 'segredo-somente-para-os-testes-automatizados';
process.env.NODE_ENV = 'test';

module.exports = {
  nomeBancoTeste,
  urlBancoTeste: url.toString(),
  urlBancoOriginal: urlOriginal,
};
