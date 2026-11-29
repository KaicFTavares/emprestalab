'use strict';

/** Fixtures e atalhos reutilizados pelos testes de integração. */

const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
// Configura DATABASE_URL antes de carregar a aplicação: caso contrário o
// pool poderia ser criado apontando para o banco de desenvolvimento.
require('./ambiente');
const app = require('../../src/app');
const { consultar } = require('../../src/config/db');
const { hojeISO, somarDias } = require('../../src/utils/validacao');

/** Cria um aluno pela API pública e devolve o agente com a sessão iniciada. */
async function criarAluno(nome = 'Aluno de Teste') {
  const sufixo = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `aluno-${sufixo}@emprestalab.test`;

  const agente = request.agent(app);
  const resposta = await agente.post('/api/auth/cadastro').send({
    nome,
    email,
    senha: 'Aluno@2026',
  });

  assert.equal(resposta.status, 201, resposta.text);
  return { agente, usuario: resposta.body.dados.usuario, email };
}

/** Autentica uma conta de demonstração e devolve o agente HTTP. */
async function entrar(email, senha) {
  const agente = request.agent(app);
  const resposta = await agente.post('/api/auth/login').send({ email, senha });

  assert.equal(resposta.status, 200, resposta.text);
  return agente;
}

/** Cria um item pelo endpoint administrativo e devolve o registro. */
async function criarItem(agenteAdmin, { quantidadeTotal = 1, nome } = {}) {
  const { rows } = await consultar('SELECT id FROM categorias ORDER BY id LIMIT 1');
  assert.ok(rows.length > 0, 'O seed deve conter ao menos uma categoria.');

  const resposta = await agenteAdmin.post('/api/itens').send({
    nome: nome || `Item de teste ${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    descricao: 'Item criado pela suíte de testes',
    categoria_id: rows[0].id,
    localizacao: 'Laboratório de Testes',
    quantidade_total: quantidadeTotal,
    estado: 'BOM',
  });

  assert.equal(resposta.status, 201, resposta.text);
  return resposta.body.dados;
}

/** Aprova uma solicitação e exige sucesso. */
async function aprovar(agenteAdmin, emprestimoId) {
  const resposta = await agenteAdmin.patch(`/api/emprestimos/${emprestimoId}/aprovar`);
  assert.equal(resposta.status, 200, resposta.text);
  return resposta.body.dados;
}

/** Verifica no banco se a senha foi armazenada somente como hash bcrypt. */
async function hashDe(email) {
  const { rows } = await consultar('SELECT senha_hash FROM usuarios WHERE email = $1', [email]);
  return rows[0]?.senha_hash ?? null;
}

async function senhaConfere(senha, hash) {
  return bcrypt.compare(senha, hash);
}

module.exports = {
  app,
  request,
  criarAluno,
  entrar,
  criarItem,
  aprovar,
  hashDe,
  senhaConfere,
  hojeISO,
  somarDias,
};
