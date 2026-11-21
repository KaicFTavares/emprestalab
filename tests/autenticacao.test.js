'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, hashDe, senhaConfere } = require('./helpers/dominio');
const { prepararBanco, descartarBanco } = require('./helpers/banco');

before(prepararBanco);
after(descartarBanco);

test('CT-01 — RN01: e-mail único é confirmado pelo banco e devolvido como 409', async () => {
  const email = `duplicado-${Date.now()}@emprestalab.test`;
  const corpo = { nome: 'Aluno Duplicado', email, senha: 'Aluno@2026' };

  const primeiro = await request(app).post('/api/auth/cadastro').send(corpo);
  assert.equal(primeiro.status, 201, primeiro.text);

  const segundo = await request(app).post('/api/auth/cadastro').send(corpo);
  assert.equal(segundo.status, 409, segundo.text);
  assert.match(segundo.body.erro, /já está cadastrado/i);
});

test('CT-02 — RN02: senha é armazenada como hash bcrypt e nunca em texto puro', async () => {
  const email = `hash-${Date.now()}@emprestalab.test`;
  const senha = 'Segura@2026';

  const resposta = await request(app).post('/api/auth/cadastro').send({
    nome: 'Aluno do Hash',
    email,
    senha,
  });
  assert.equal(resposta.status, 201, resposta.text);

  const hash = await hashDe(email);
  assert.ok(hash, 'O usuário deve existir no banco.');
  assert.notEqual(hash, senha);
  assert.match(hash, /^\$2[aby]\$/, 'O hash deve ter o formato bcrypt.');
  assert.equal(await senhaConfere(senha, hash), true);
});
