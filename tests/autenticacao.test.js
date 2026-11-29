'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, hashDe, senhaConfere, gerarCpf } = require('./helpers/dominio');
const { prepararBanco, descartarBanco } = require('./helpers/banco');

before(prepararBanco);
after(descartarBanco);

test('CT-01 — RN01: CPF único é confirmado pelo banco e devolvido como 409', async () => {
  const cpf = gerarCpf();
  const corpo = { nome: 'Aluno Duplicado', cpf, senha: 'Aluno@2026' };

  const primeiro = await request(app).post('/api/auth/cadastro').send(corpo);
  assert.equal(primeiro.status, 201, primeiro.text);

  const segundo = await request(app).post('/api/auth/cadastro').send(corpo);
  assert.equal(segundo.status, 409, segundo.text);
  assert.match(segundo.body.erro, /já está cadastrado/i);
});

test('CT-02 — RN02: senha é armazenada como hash bcrypt e nunca em texto puro', async () => {
  const cpf = gerarCpf();
  const senha = 'Segura@2026';

  const resposta = await request(app).post('/api/auth/cadastro').send({
    nome: 'Aluno do Hash',
    cpf,
    senha,
  });
  assert.equal(resposta.status, 201, resposta.text);

  const hash = await hashDe(cpf);
  assert.ok(hash, 'O usuário deve existir no banco.');
  assert.notEqual(hash, senha);
  assert.match(hash, /^\$2[aby]\$/, 'O hash deve ter o formato bcrypt.');
  assert.equal(await senhaConfere(senha, hash), true);
});

test('CT-01b — RN01: CPF com dígito verificador inválido é recusado com 400', async () => {
  const resposta = await request(app).post('/api/auth/cadastro').send({
    nome: 'Aluno CPF Errado',
    cpf: '111.111.111-11',
    senha: 'Aluno@2026',
  });

  assert.equal(resposta.status, 400, resposta.text);
  assert.match(resposta.body.erro, /CPF válido/i);
});

test('CT-01c — RN01: CPF é normalizado, então com máscara e sem máscara são o mesmo registro', async () => {
  const cpf = gerarCpf();
  const comMascara = `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`;

  const primeiro = await request(app)
    .post('/api/auth/cadastro')
    .send({ nome: 'Aluno Mascarado', cpf: comMascara, senha: 'Aluno@2026' });
  assert.equal(primeiro.status, 201, primeiro.text);
  assert.equal(primeiro.body.dados.usuario.cpf, cpf, 'O banco guarda só os dígitos.');

  const segundo = await request(app)
    .post('/api/auth/cadastro')
    .send({ nome: 'Aluno Sem Máscara', cpf, senha: 'Aluno@2026' });
  assert.equal(segundo.status, 409, segundo.text);
});
