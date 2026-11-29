'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  entrar,
  criarAluno,
  criarItem,
  aprovar,
  hojeISO,
  somarDias,
} = require('./helpers/dominio');
const { prepararBanco, descartarBanco } = require('./helpers/banco');

before(prepararBanco);
after(descartarBanco);

async function solicitarItem(aluno, itemId) {
  const resposta = await aluno.agente.post('/api/emprestimos').send({
    item_id: itemId,
    data_inicio_prevista: somarDias(hojeISO(), 1),
  });
  assert.equal(resposta.status, 201, resposta.text);
  return resposta.body.dados;
}

test('CT-11 — RN07: retirada e devolução registram datas e estado de conservação', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const aluno = await criarAluno('Aluno do Ciclo Completo');
  const item = await criarItem(admin, { nome: 'Item do ciclo completo' });
  const emprestimo = await solicitarItem(aluno, item.id);

  await aprovar(admin, emprestimo.id);
  const retirada = await admin.patch(`/api/emprestimos/${emprestimo.id}/retirar`);
  assert.equal(retirada.status, 200, retirada.text);
  assert.equal(retirada.body.dados.status, 'RETIRADO');
  assert.equal(retirada.body.dados.data_retirada, hojeISO());

  const devolucao = await admin.patch(`/api/emprestimos/${emprestimo.id}/devolver`).send({
    estado: 'REGULAR',
    observacao: 'Apresenta desgaste leve na carcaça.',
  });
  assert.equal(devolucao.status, 200, devolucao.text);
  assert.equal(devolucao.body.dados.status, 'DEVOLVIDO');
  assert.equal(devolucao.body.dados.data_devolucao, hojeISO());
  assert.equal(devolucao.body.dados.estado_devolucao, 'REGULAR');
  assert.match(devolucao.body.dados.observacao, /desgaste/i);

  const notificacoes = await aluno.agente.get('/api/notificacoes');
  const tipos = notificacoes.body.dados.map((notificacao) => notificacao.tipo);
  assert.ok(tipos.includes('APROVACAO'));
  assert.ok(tipos.includes('RETIRADA'));
  assert.ok(tipos.includes('DEVOLUCAO'));
});

test('CT-12 — RN12: recusa exige motivo com pelo menos cinco caracteres', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const aluno = await criarAluno('Aluno da Recusa');
  const item = await criarItem(admin, { nome: 'Item recusado' });
  const emprestimo = await solicitarItem(aluno, item.id);

  const motivoCurto = await admin.patch(`/api/emprestimos/${emprestimo.id}/recusar`).send({
    motivo: 'não',
  });
  assert.equal(motivoCurto.status, 400, motivoCurto.text);
  assert.deepEqual(motivoCurto.body.detalhe.campos, ['motivo']);

  const recusa = await admin.patch(`/api/emprestimos/${emprestimo.id}/recusar`).send({
    motivo: 'O item já foi reservado para outra disciplina.',
  });
  assert.equal(recusa.status, 200, recusa.text);
  assert.equal(recusa.body.dados.status, 'RECUSADO');
  assert.match(recusa.body.dados.observacao, /outra disciplina/i);
});

test('CT-13 — RN13: devolução diferente de BOM exige descrição da ocorrência', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const aluno = await criarAluno('Aluno da Ocorrência');
  const item = await criarItem(admin, { nome: 'Item com avaria' });
  const emprestimo = await solicitarItem(aluno, item.id);

  await aprovar(admin, emprestimo.id);
  await admin.patch(`/api/emprestimos/${emprestimo.id}/retirar`);

  const semDescricao = await admin.patch(`/api/emprestimos/${emprestimo.id}/devolver`).send({
    estado: 'RUIM',
    observacao: '',
  });
  assert.equal(semDescricao.status, 400, semDescricao.text);
  assert.deepEqual(semDescricao.body.detalhe.campos, ['observacao']);

  const comDescricao = await admin.patch(`/api/emprestimos/${emprestimo.id}/devolver`).send({
    estado: 'RUIM',
    observacao: 'Conector quebrado durante a devolução.',
  });
  assert.equal(comDescricao.status, 200, comDescricao.text);
  assert.equal(comDescricao.body.dados.estado_devolucao, 'RUIM');
  assert.match(comDescricao.body.dados.observacao, /conector/i);
});

test('CT-14 — RF11: o aluno cancela a própria solicitação, mas não a de outro', async () => {
  const primeiro = await criarAluno('Primeiro Cancelador');
  const segundo = await criarAluno('Segundo Cancelador');
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { nome: 'Item cancelável' });

  const emprestimo = await solicitarItem(primeiro, item.id);
  const emprestimoDoSegundo = await solicitarItem(segundo, item.id);

  const porOutro = await segundo.agente.patch(`/api/emprestimos/${emprestimo.id}/cancelar`);
  assert.equal(porOutro.status, 403, porOutro.text);

  const proprio = await primeiro.agente.patch(`/api/emprestimos/${emprestimo.id}/cancelar`);
  assert.equal(proprio.status, 200, proprio.text);
  assert.equal(proprio.body.dados.status, 'CANCELADO');

  const segundoProprio = await segundo.agente.patch(
    `/api/emprestimos/${emprestimoDoSegundo.id}/cancelar`
  );
  assert.equal(segundoProprio.status, 200, segundoProprio.text);
});

test('CT-15 — RN09: item sem unidades permanece visível, mas não pode ser solicitado', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const aluno = await criarAluno('Aluno do Item Zerado');

  const catalogo = await admin
    .get('/api/itens')
    .query({ busca: 'Osciloscópio digital 100 MHz', por_pagina: 50 });
  assert.equal(catalogo.status, 200, catalogo.text);

  const item = catalogo.body.dados.find(
    (registro) => registro.nome === 'Osciloscópio digital 100 MHz'
  );
  assert.ok(item, 'O item sem unidades deve continuar visível no catálogo.');
  assert.equal(item.quantidade_total, 0);
  assert.equal(item.disponiveis_agora, 0);

  const solicitacao = await aluno.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: somarDias(hojeISO(), 1),
  });
  assert.equal(solicitacao.status, 409, solicitacao.text);
  assert.match(solicitacao.body.erro, /sem unidades/i);
});
