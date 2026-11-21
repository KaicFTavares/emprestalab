'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, entrar, criarItem } = require('./helpers/dominio');
const { prepararBanco, descartarBanco } = require('./helpers/banco');

before(prepararBanco);
after(descartarBanco);

test('CT-03 — RN03/RNF04: perfil ALUNO recebe 403 em todas as operações administrativas', async () => {
  const aluno = await entrar('ana@emprestalab.test', 'Aluno@2026');

  const casos = [
    ['POST', '/api/itens', { nome: 'Não deve criar' }],
    ['POST', '/api/categorias', { nome: 'Não deve criar' }],
    ['GET', '/api/emprestimos', undefined],
    ['GET', '/api/painel/resumo', undefined],
  ];

  for (const [metodo, caminho, corpo] of casos) {
    let requisicao = aluno[metodo.toLowerCase()](caminho);
    if (corpo) requisicao = requisicao.send(corpo);

    const resposta = await requisicao;
    assert.equal(resposta.status, 403, `${metodo} ${caminho}: ${resposta.text}`);
  }
});

test('CT-03 — rota privada exige sessão e administrador consegue acessar', async () => {
  const anonimo = await request(app).get('/api/itens');
  assert.equal(anonimo.status, 401, anonimo.text);

  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const painel = await admin.get('/api/painel/resumo');
  assert.equal(painel.status, 200, painel.text);
  assert.ok(painel.body.dados.resumo);
});

test('CT-03 — escrita de item é autorizada somente para ADMIN', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { nome: 'Item exclusivo de administrador' });
  assert.equal(item.ativo, true);
});
