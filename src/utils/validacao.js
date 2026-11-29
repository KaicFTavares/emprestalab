const { ErroHttp } = require('./erros');

const FORMATO_CPF = /^\d{11}$/;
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

/**
 * Remove pontos, traços e espaços do CPF: "529.483.716-19" vira "52948371619".
 * Guardar sempre no mesmo formato evita dois cadastros da mesma pessoa.
 */
function normalizarCpf(cpf) {
  return String(cpf ?? '').replace(/\D/g, '');
}

/**
 * Valida o CPF pelo dígito verificador (algoritmo módulo 11).
 *
 * Cada um dos dois últimos dígitos é calculado a partir dos anteriores: o
 * primeiro usa os 9 primeiros dígitos com pesos 10..2; o segundo usa os 10
 * primeiros com pesos 11..2. O resto da divisão por 11 vira o dígito (10 vira
 * 0). Se o resultado não bate com o que foi digitado, o CPF é inválido.
 *
 * A sequência repetida (111.111.111-11, 222.222.222-22...) passa na conta,
 * mas não é um CPF real, por isso é recusada antes.
 */
function validarCpf(cpf) {
  const digitos = normalizarCpf(cpf);
  if (!FORMATO_CPF.test(digitos)) return false;
  if (/^(\d)\1{10}$/.test(digitos)) return false;

  const calcularDigito = (base) => {
    let soma = 0;
    for (let i = 0; i < base.length; i += 1) {
      soma += Number(base[i]) * (base.length + 1 - i);
    }
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  const base = digitos.slice(0, 9);
  const primeiro = calcularDigito(base);
  const segundo = calcularDigito(base + primeiro);
  return digitos === `${base}${primeiro}${segundo}`;
}

/** Formata "52948371619" como "529.483.716-19" para exibir na tela. */
function formatarCpf(cpf) {
  const digitos = normalizarCpf(cpf);
  if (digitos.length !== 11) return digitos;
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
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
  normalizarCpf,
  validarCpf,
  formatarCpf,
  validarSenha,
  ehDataISO,
  hojeISO,
  somarDias,
  inteiroPositivo,
};
