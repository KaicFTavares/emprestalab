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

test('CT-04 — RN04: intervalos que apenas se encostam não consomem a mesma unidade', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { quantidadeTotal: 1, nome: 'Item de intervalo semiaberto' });
  const inicio = somarDias(hojeISO(), 1);

  const primeiro = await criarAluno('Primeiro Aluno');
  const solicitacao = await primeiro.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: inicio,
  });
  assert.equal(solicitacao.status, 201, solicitacao.text);
  await aprovar(admin, solicitacao.body.dados.id);

  // A devolução do primeiro empréstimo ocorre no início do segundo período.
  const encostando = somarDias(inicio, 7);
  const segundo = await criarAluno('Segundo Aluno');
  const adjacente = await segundo.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: encostando,
  });
  assert.equal(adjacente.status, 201, adjacente.text);

  // Um período realmente sobreposto, por outro aluno, deve ser rejeitado.
  const terceiro = await criarAluno('Terceiro Aluno');
  const sobreposto = await terceiro.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: somarDias(inicio, 1),
  });
  assert.equal(sobreposto.status, 409, sobreposto.text);
  assert.match(sobreposto.body.erro, /não há unidade/i);
});

test('CT-05 — RN04: a consulta de disponibilidade informa a próxima data livre', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { quantidadeTotal: 1, nome: 'Item sem unidade livre' });
  const inicio = somarDias(hojeISO(), 1);

  const primeiro = await criarAluno('Aluno do Primeiro Período');
  const solicitacao = await primeiro.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: inicio,
  });
  assert.equal(solicitacao.status, 201, solicitacao.text);
  await aprovar(admin, solicitacao.body.dados.id);

  const segundo = await criarAluno('Aluno do Período Sobreposto');
  const resposta = await segundo.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: somarDias(inicio, 1),
  });

  assert.equal(resposta.status, 409, resposta.text);
  assert.ok(resposta.body.detalhe);
  assert.ok(resposta.body.detalhe.proxima_data_livre);
  assert.match(resposta.body.erro, /próxima data livre/i);
});

test('CT-06 — RN04: a aprovação revalida a disponibilidade no momento da decisão', async () => {
  const admin = await entrar('admin@emprestalab.test', 'Admin@2026');
  const item = await criarItem(admin, { quantidadeTotal: 1, nome: 'Item de aprovação concorrente' });
  const inicio = somarDias(hojeISO(), 1);

  const primeiro = await criarAluno('Primeiro Solicitante');
  const segundo = await criarAluno('Segundo Solicitante');

  const primeira = await primeiro.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: inicio,
  });
  const segunda = await segundo.agente.post('/api/emprestimos').send({
    item_id: item.id,
    data_inicio_prevista: inicio,
  });
  assert.equal(primeira.status, 201, primeira.text);
  assert.equal(segunda.status, 201, segunda.text);

  await aprovar(admin, primeira.body.dados.id);

  const segundaAprovacao = await admin.patch(`/api/emprestimos/${segunda.body.dados.id}/aprovar`);
  assert.equal(segundaAprovacao.status, 409, segundaAprovacao.text);
  assert.match(segundaAprovacao.body.erro, /unidades livres/i);
});
