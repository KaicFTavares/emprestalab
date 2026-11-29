/* ==========================================================================
   EmprestaLab — módulo comum do front-end
   --------------------------------------------------------------------------
   Cliente HTTP (Fetch API), utilidades de DOM, formatação e mensagens.
   ========================================================================== */

'use strict';

/* -------------------------------------------------------------------------- */
/* Cliente HTTP                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Erro de API: carrega o status HTTP, a mensagem que o servidor enviou e o
 * detalhe opcional (por exemplo, a lista de campos inválidos).
 */
class ErroApi extends Error {
  constructor(mensagem, status, detalhe) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.detalhe = detalhe;
  }
}

const api = {
  base: '/api',

  /**
   * Monta os cabeçalhos da requisição. O cookie de sessão é enviado
   * automaticamente porque a requisição usa `credentials: 'same-origin'`.
   */
  cabecalhos(temCorpo) {
    const cabecalhos = { Accept: 'application/json' };
    if (temCorpo) cabecalhos['Content-Type'] = 'application/json';
    return cabecalhos;
  },

  async obter(caminho, parametros) {
    const url = parametros ? `${api.base}${caminho}?${parametros}` : `${api.base}${caminho}`;
    return api.enviar(url, 'GET');
  },

  async enviar(caminho, metodo, corpo) {
    const opcoes = {
      method: metodo,
      headers: api.cabecalhos(corpo !== undefined),
      credentials: 'same-origin',
    };

    if (corpo !== undefined) opcoes.body = JSON.stringify(corpo);

    let resposta;
    try {
      resposta = await fetch(caminho.startsWith('/api') ? caminho : `${api.base}${caminho}`, opcoes);
    } catch (erro) {
      throw new ErroApi('Não foi possível falar com o servidor. Verifique sua conexão.', 0, null);
    }

    // 204: resposta sem conteúdo (exclusão, logout).
    if (resposta.status === 204) return null;

    let dados = null;
    const tipo = resposta.headers.get('content-type') || '';
    if (tipo.includes('application/json')) {
      dados = await resposta.json();
    }

    if (!resposta.ok) {
      const mensagem = (dados && dados.erro) || 'Ocorreu um erro inesperado. Tente novamente.';
      throw new ErroApi(mensagem, resposta.status, dados ? dados.detalhe : null);
    }

    return dados;
  },

  criar(caminho, corpo) {
    return api.enviar(caminho, 'POST', corpo);
  },

  atualizar(caminho, corpo) {
    return api.enviar(caminho, 'PUT', corpo);
  },

  alterar(caminho, corpo) {
    return api.enviar(caminho, 'PATCH', corpo);
  },

  remover(caminho) {
    return api.enviar(caminho, 'DELETE');
  },
};

/* -------------------------------------------------------------------------- */
/* Utilidades de DOM e texto                                                  */
/* -------------------------------------------------------------------------- */

const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
const $$ = (seletor, raiz = document) => Array.from(raiz.querySelectorAll(seletor));

/**
 * Escapa texto antes de colocá-lo dentro de HTML.
 * Os dados vêm do banco e podem ter sido digitados por qualquer usuário;
 * inseri-los sem escape abriria porta para XSS.
 *
 * As substituições usam entidades numéricas (&#60; e não <) para que
 * o próprio código-fonte não dependa de literais HTML.
 */
const ENTIDADES_HTML = {
  38: 'amp', // &
  60: 'lt', // <
  62: 'gt', // >
  34: 'quot', // "
  39: '39', // '
};

function escaparHtml(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (caractere) => {
    return `&#${ENTIDADES_HTML[caractere.charCodeAt(0)]};`;
  });
}

/** Cria um elemento com atributos e filhos, sem passar por innerHTML. */
function criarElemento(tag, atributos = {}, filhos = []) {
  const elemento = document.createElement(tag);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (chave === 'class') elemento.className = valor;
    else if (chave === 'texto') elemento.textContent = valor;
    else if (chave === 'html') elemento.innerHTML = valor;
    else if (valor !== null && valor !== undefined) elemento.setAttribute(chave, valor);
  }
  for (const filho of [].concat(filhos)) {
    if (filho === null || filho === undefined) continue;
    elemento.append(
      typeof filho === 'string' ? document.createTextNode(filho) : filho
    );
  }
  return elemento;
}

/* -------------------------------------------------------------------------- */
/* Formatação                                                                 */
/* -------------------------------------------------------------------------- */

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** "2026-11-25" → "25/11/2026". A API sempre devolve datas em texto ISO. */
function formatarData(iso) {
  if (!iso) return '—';
  const partes = String(iso).slice(0, 10).split('-');
  if (partes.length !== 3) return iso;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function formatarDataLonga(iso) {
  if (!iso) return '—';
  const partes = String(iso).slice(0, 10).split('-');
  if (partes.length !== 3) return iso;
  return `${Number(partes[2])} de ${MESES[Number(partes[1]) - 1]} de ${partes[0]}`;
}

/** "52948371619" → "529.483.716-19". Usado para exibir o CPF na tela. */
function formatarCpf(cpf) {
  const digitos = String(cpf ?? '').replace(/\D/g, '');
  if (digitos.length !== 11) return String(cpf ?? '—');
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}

/**
 * Confere o dígito verificador do CPF no navegador.
 * É a mesma regra do servidor, repetida aqui só para avisar o usuário antes de
 * enviar o formulário. Quem decide de verdade continua sendo o servidor.
 */
function validarCpf(cpf) {
  const digitos = String(cpf ?? '').replace(/\D/g, '');
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false;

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

/** Data e hora do banco (timestamp com fuso) → "21/11/2026 às 08:30". */
function formatarDataHora(valor) {
  if (!valor) return '—';
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return valor;
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const horas = String(data.getHours()).padStart(2, '0');
  const minutos = String(data.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${data.getFullYear()} às ${horas}:${minutos}`;
}

/** "hoje", "amanhã", "em 3 dias" — usado nos prazos. */
function textoPrazo(iso) {
  if (!iso) return '—';
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const alvo = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  const dias = Math.round((alvo - hoje) / 86400000);

  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  if (dias === -1) return 'ontem';
  if (dias > 0) return `em ${dias} dias`;
  return `há ${Math.abs(dias)} dias`;
}

/** Dicionário de status: cor do selo e rótulo amigável. */
const STATUS = {
  SOLICITADO: { rotulo: 'Solicitado', selo: 'ambar' },
  APROVADO: { rotulo: 'Aprovado', selo: 'azul' },
  RECUSADO: { rotulo: 'Recusado', selo: 'vermelho' },
  RETIRADO: { rotulo: 'Retirado', selo: 'ambar' },
  DEVOLVIDO: { rotulo: 'Devolvido', selo: 'verde' },
  CANCELADO: { rotulo: 'Cancelado', selo: 'neutro' },
};

function seloDeStatus(status, extra = '') {
  const info = STATUS[status] || { rotulo: status, selo: 'neutro' };
  const texto = extra ? `${info.rotulo} · ${extra}` : info.rotulo;
  return `<span class="selo selo--${info.selo}">${escaparHtml(texto)}</span>`;
}

/* -------------------------------------------------------------------------- */
/* Mensagens temporárias (toast)                                              */
/* -------------------------------------------------------------------------- */

function mostrarToast(mensagem, tipo = 'sucesso') {
  let area = $('.avisos-flutuantes');
  if (!area) {
    area = criarElemento('div', { class: 'avisos-flutuantes', role: 'status', 'aria-live': 'polite' });
    document.body.append(area);
  }

  const toast = criarElemento('div', { class: `toast toast--${tipo}`, texto: mensagem });
  area.append(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity .25s';
    setTimeout(() => toast.remove(), 250);
  }, 4000);
}

/** Mostra erro da API como toast, com a mensagem que o servidor enviou. */
function mostrarErro(erro) {
  console.error(erro);
  const mensagem = erro instanceof ErroApi ? erro.message : 'Ocorreu um erro inesperado.';
  mostrarToast(mensagem, 'erro');
}
