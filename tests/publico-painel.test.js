'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, entrar, criarAluno, criarItem } = require('./helpers/dominio');
const { prepararBanco, descartarBanco } = require('./helpers/banco');

before(prepararBanco);
after(descartarBanco);

test('vitrine pública — consulta sem sessão não expõe dados de usuários', async () => {
  const resposta = await request(app).get('/api/publico/itens?por_pagina=50');

  assert.equal(resposta.status, 200, resposta.text);
  assert.ok(Array.isArray(resposta.body.dados));
  assert.ok(resposta.body.dados.length > 0);

  for (const item of resposta.body.dados) {
    assert.ok(item.nome);
    assert.ok(item.categoria);
    assert.ok(item.localizacao);
    assert.equal(item.usuario_nome, undefined);
    assert.equal(item.email, undefined);
  }
});

test('vitrine pública — categorias trazem somente dados de catálogo', async () => {
  const resposta = await request(app).get('/api/publico/categorias');
  assert.equal(resposta.status, 200, resposta.text);

  for (const categoria of resposta.body.dados) {
    assert.deepEqual(Object.keys(categoria).sort(), ['id', 'nome', 'total_itens']);
  }
});

test('painel — ADMIN recebe indicadores e ALUNO recebe 403', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const painel = await admin.get('/api/painel/resumo');

  assert.equal(painel.status, 200, painel.text);
  assert.equal(typeof painel.body.dados.resumo.ativos, 'number');
  assert.ok(Array.isArray(painel.body.dados.mais_usados));
  assert.ok(Array.isArray(painel.body.dados.por_localizacao));
  assert.ok(Array.isArray(painel.body.dados.emprestimos_atrasados));

  const aluno = await criarAluno('Aluno do Painel');
  const bloqueado = await aluno.agente.get('/api/painel/resumo');
  assert.equal(bloqueado.status, 403, bloqueado.text);
});

test('QR code — ADMIN recebe uma imagem PNG e ALUNO recebe 403', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { nome: 'Item com etiqueta QR' });

  const resposta = await admin.get(`/api/itens/${item.id}/qrcode`);
  assert.equal(resposta.status, 200, resposta.text);
  assert.match(resposta.headers['content-type'], /^image\/png/);
  assert.ok(Buffer.isBuffer(resposta.body));
  assert.ok(resposta.body.length > 100);

  const aluno = await criarAluno('Aluno da etiqueta QR');
  const bloqueado = await aluno.agente.get(`/api/itens/${item.id}/qrcode`);
  assert.equal(bloqueado.status, 403, bloqueado.text);
});
