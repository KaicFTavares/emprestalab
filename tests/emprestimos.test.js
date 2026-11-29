'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  entrar,
  criarAluno,
  criarItem,
  hojeISO,
  somarDias,
} = require('./helpers/dominio');
const { prepararBanco, descartarBanco } = require('./helpers/banco');
const { consultar } = require('../src/config/db');

before(prepararBanco);
after(descartarBanco);

test('CT-07 — RN05: o prazo de devolução é sete dias após a data prevista de retirada', async () => {
  const aluno = await criarAluno('Aluno do Prazo');
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { nome: 'Item com prazo padrão' });
  const inicio = somarDias(hojeISO(), 1);

  const resposta = await aluno.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: inicio,
  });

  assert.equal(resposta.status, 201, resposta.text);
  assert.equal(resposta.body.dados.data_inicio_prevista, inicio);
  assert.equal(resposta.body.dados.data_prevista, somarDias(inicio, 7));
});

test('CT-08 — RN06: usuário com empréstimo atrasado recebe bloqueio identificando a pendência', async () => {
  const carlos = await entrar('carlos@emprestalab.test', 'Aluno@2026');
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { nome: 'Item bloqueado por atraso' });

  const resposta = await carlos.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: somarDias(hojeISO(), 1),
  });

  assert.equal(resposta.status, 409, resposta.text);
  assert.match(resposta.body.erro, /atraso/i);
  assert.ok(Array.isArray(resposta.body.detalhe.emprestimos_em_atraso));
  assert.ok(resposta.body.detalhe.emprestimos_em_atraso.length > 0);
});

test('CT-09 — RN08: desativar item preserva o registro e o histórico', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const aluno = await criarAluno('Aluno do Item Desativado');
  const item = await criarItem(admin, { nome: 'Item com histórico' });

  const solicitacao = await aluno.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: somarDias(hojeISO(), 1),
  });
  assert.equal(solicitacao.status, 201, solicitacao.text);

  const desativacao = await admin.delete(`/api/itens/${item.id}`);
  assert.equal(desativacao.status, 204, desativacao.text);

  const { rows } = await consultar('SELECT ativo FROM itens WHERE id = $1', [item.id]);
  assert.equal(rows.length, 1, 'O item não pode ser apagado fisicamente.');
  assert.equal(rows[0].ativo, false);

  const catalogo = await admin.get('/api/itens?por_pagina=50');
  assert.equal(catalogo.status, 200, catalogo.text);
  assert.equal(
    catalogo.body.dados.some((registro) => registro.id === item.id),
    false
  );
});

test('CT-10 — RN11: o mesmo aluno não abre duas solicitações vivas do mesmo item', async () => {
  const aluno = await criarAluno('Aluno Duplicador');
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { nome: 'Item de solicitação única' });
  const inicio = somarDias(hojeISO(), 1);

  const primeira = await aluno.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: inicio,
  });
  assert.equal(primeira.status, 201, primeira.text);

  const segunda = await aluno.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: somarDias(inicio, 1),
  });
  assert.equal(segunda.status, 409, segunda.text);
  assert.match(segunda.body.erro, /já tem uma solicitação/i);
});

test('RN10 — data de retirada no passado é rejeitada com 422', async () => {
  const aluno = await criarAluno('Aluno de Data Inválida');
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { nome: 'Item de data inválida' });

  const resposta = await aluno.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: somarDias(hojeISO(), -1),
  });

  assert.equal(resposta.status, 422, resposta.text);
  assert.match(resposta.body.erro, /passado/i);
});
