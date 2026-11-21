'use strict';

/**
 * Inicializa um banco de testes estável, sem tocar no banco de aplicação.
 *
 * Uso:
 *   npm run db:test:init
 *
 * O banco padrão é "emprestalab_test". Para usar outro nome, exporte
 * TEST_DATABASE_URL antes de executar o comando.
 */

const path = require('node:path');
const { execFileSync } = require('node:child_process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const url = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
if (!process.env.TEST_DATABASE_URL) {
  url.pathname = '/emprestalab_test';
}

const nome = url.pathname.replace(/^\//, '');
if (!nome.includes('test')) {
  throw new Error('O banco de teste precisa ter "test" no nome.');
}

url.search = '';
url.hash = '';

execFileSync(process.execPath, [path.join(__dirname, 'init-db.js')], {
  cwd: path.join(__dirname, '..'),
  env: {
    ...process.env,
    DATABASE_URL: url.toString(),
  },
  stdio: 'inherit',
});
