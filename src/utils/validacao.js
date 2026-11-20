const { ErroHttp } = require('./erros');

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FORMATO_SENHA = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Verifica se todos os campos informados existem e não estão vazios.
 * A mensagem lista os campos que faltam, para o usuário saber o que corrigir
 * (RNF05: causa + ação).
 */
function exigirCampos(corpo, campos) {
  const ausentes = campos.filter((campo) => !String(corpo?.[campo] ?? '').trim());
  if (ausentes.length > 0) {
    throw new ErroHttp(400, `Preencha os campos obrigatórios: ${ausentes.join(', ')}.`, {
      campos: ausentes,
    });
  }
}

/** Remove espaços e padroniza o e-mail em minúsculas (evita duplicata por caixa). */
function normalizarEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

function validarEmail(email) {
  return FORMATO_EMAIL.test(email) && email.length <= 160;
}

/** Senha: no mínimo 8 caracteres, com pelo menos uma letra e um número. */
function validarSenha(senha) {
  return FORMATO_SENHA.test(String(senha ?? ''));
}

/**
 * Valida data no formato ISO (AAAA-MM-DD) conferindo o calendário de verdade:
 * "2026-02-31" passa na expressão regular, mas não existe. Comparar a data
 * reconstruída com a original detecta isso.
 */
function ehDataISO(texto) {
  if (!FORMATO_DATA.test(String(texto ?? ''))) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

/** Data de hoje no formato ISO, no fuso local (não UTC). */
function hojeISO() {
  const agora = new Date();
  const deslocamento = agora.getTimezoneOffset() * 60_000;
  return new Date(agora.getTime() - deslocamento).toISOString().slice(0, 10);
}

/** Soma dias corridos a uma data ISO e devolve outra data ISO. */
function somarDias(dataISO, dias) {
  const data = new Date(`${dataISO}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

/** Converte texto em inteiro positivo ou devolve null. */
function inteiroPositivo(valor) {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

module.exports = {
  exigirCampos,
  normalizarEmail,
  validarEmail,
  validarSenha,
  ehDataISO,
  hojeISO,
  somarDias,
  inteiroPositivo,
};
