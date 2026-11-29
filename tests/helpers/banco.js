'use strict';

/**
 * Criação e descarte do banco temporário usado pela suíte.
 *
 * O nome do banco é validado em ambiente.js antes de qualquer operação.
 * Assim, mesmo um erro nesta camada não consegue alcançar o banco de
 * desenvolvimento "emprestalab".
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const { Client } = require('pg');
const { nomeBancoTeste, urlBancoTeste } = require('./ambiente');
const { consultar, fecharPool } = require('../../src/config/db');

async function clienteDeManutencao() {
  const url = new URL(urlBancoTeste);
  url.pathname = '/postgres';
  return new Client({ connectionString: url.toString() });
}

async function garantirBanco() {
  const cliente = await clienteDeManutencao();
  await cliente.connect();

  try {
    const { rows } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      nomeBancoTeste,
    ]);

    if (rows.length === 0) {
      // O nome foi validado por expressão regular em ambiente.js; ele não
      // contém dado do usuário e pode ser interpolado com segurança.
      await cliente.query(`CREATE DATABASE "${nomeBancoTeste}"`);
    }
  } finally {
    await cliente.end();
  }
}

async function aplicarArquivo(cliente, nomeArquivo) {
  const caminho = path.join(__dirname, '..', '..', 'db', nomeArquivo);
  const sql = await fs.readFile(caminho, 'utf8');
  await cliente.query(sql);
}

async function prepararBanco() {
  await garantirBanco();

  // Guarda de segurança: se a URL for alterada por engano, abortamos antes
  // de qualquer TRUNCATE ou escrita em um banco que não seja de teste.
  const { rows } = await consultar('SELECT current_database() AS banco');
  if (!rows[0].banco.includes('test')) {
    throw new Error(`A suíte recusou operar no banco ${rows[0].banco}.`);
  }

  const cliente = new Client({ connectionString: urlBancoTeste });
  await cliente.connect();

  try {
    await aplicarArquivo(cliente, 'schema.sql');
    await aplicarArquivo(cliente, 'seed.sql');
  } finally {
    await cliente.end();
  }
}

async function descartarBanco() {
  await fecharPool();

  const cliente = await clienteDeManutencao();
  await cliente.connect();

  try {
    // WITH (FORCE) encerra eventual conexão remanescente da tabela de
    // sessões. O nome continua validado antes de chegar aqui.
    await cliente.query(`DROP DATABASE IF EXISTS "${nomeBancoTeste}" WITH (FORCE)`);
  } finally {
    await cliente.end();
  }
}

module.exports = { prepararBanco, descartarBanco };
