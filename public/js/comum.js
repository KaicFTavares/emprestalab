/* ==========================================================================
   EmprestaLab — módulo comum do front-end
   --------------------------------------------------------------------------
   Concentra o que todas as páginas precisam: cliente HTTP (Fetch API),
   sessão, cabeçalho com navegação e sino de notificações, mensagens
   temporárias e formatação de datas.

   Não há framework: o JavaScript conversa com o DOM e com a API, como
   pede a disciplina.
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

/* -------------------------------------------------------------------------- */
/* Sessão                                                                     */
/* -------------------------------------------------------------------------- */

let usuarioAtual = null;

/**
 * Descobre quem está logado. Se a sessão não existir, a API responde 401 e
 * o usuário é tratado como visitante.
 */
async function carregarSessao() {
  try {
    const dados = await api.obter('/auth/eu');
    usuarioAtual = dados.dados.usuario;
  } catch (erro) {
    if (erro.status !== 401) console.warn('Falha ao consultar a sessão:', erro.message);
    usuarioAtual = null;
  }
  return usuarioAtual;
}

/** Redireciona para o login quando não há sessão válida. */
async function exigirLogin(destino = 'catalogo.html') {
  const usuario = await carregarSessao();
  if (!usuario) {
    window.location.href = `login.html?destino=${encodeURIComponent(destino)}`;
    return null;
  }
  return usuario;
}

/* -------------------------------------------------------------------------- */
/* Cabeçalho, navegação e sino de notificações                                */
/* -------------------------------------------------------------------------- */

/**
 * Monta o cabeçalho de acordo com o perfil de quem está logado.
 * O mesmo cabeçalho serve a todas as páginas: a navegação muda porque o
 * servidor devolve o perfil, e não porque cada HTML tem uma versão.
 */
function montarCabecalho(usuario) {
  const destino = $('#cabecalho');
  if (!destino) return;

  const links = usuario
    ? [
        { href: 'catalogo.html', texto: 'Catálogo' },
        { href: 'meus-emprestimos.html', texto: 'Meus empréstimos' },
        ...(usuario.perfil === 'ADMIN'
          ? [
              { href: 'admin.html', texto: 'Administração' },
              { href: 'painel.html', texto: 'Painel' },
            ]
          : []),
      ]
    : [{ href: 'index.html', texto: 'Catálogo público' }];

  destino.innerHTML = '';

  const esquerda = criarElemento('a', { class: 'marca', href: usuario ? 'catalogo.html' : 'index.html' }, [
    criarElemento('span', { class: 'marca__logo', texto: 'EL', 'aria-hidden': 'true' }),
    criarElemento('span', { class: 'marca__texto' }, [
      criarElemento('strong', { texto: 'EmprestaLab' }),
      criarElemento('span', { texto: 'ICET / UFAM' }),
    ]),
  ]);

  const navegacao = criarElemento('nav', { class: 'navegacao', 'aria-label': 'Navegação principal' });

  for (const link of links) {
    const paginaAtual = window.location.pathname.endsWith(link.href);
    const ancora = criarElemento('a', { href: link.href, texto: link.texto });
    if (paginaAtual) ancora.setAttribute('aria-current', 'page');
    navegacao.append(ancora);
  }

  const acoes = criarElemento('div', { class: 'linha' });

  if (usuario) {
    // Sino de notificações
    const sino = criarElemento('div', { class: 'linha', style: 'position:relative' });
    const botao = criarElemento('button', {
      class: 'sino',
      type: 'button',
      'aria-label': 'Abrir notificações',
      'aria-expanded': 'false',
      texto: '🔔',
    });
    const contador = criarElemento('span', { class: 'sino__contador', texto: '0', hidden: 'hidden' });
    const painel = criarElemento('div', { class: 'painel-sino', hidden: 'hidden' });
    botao.append(contador);

    botao.addEventListener('click', async () => {
      const aberto = !painel.hasAttribute('hidden');
      if (aberto) {
        painel.setAttribute('hidden', 'hidden');
        botao.setAttribute('aria-expanded', 'false');
        return;
      }
      painel.setAttribute('hidden', 'hidden');
      painel.removeAttribute('hidden');
      botao.setAttribute('aria-expanded', 'true');
      await carregarNotificacoes(painel, contador);
    });

    document.addEventListener('click', (evento) => {
      if (!sino.contains(evento.target) && !painel.hasAttribute('hidden')) {
        painel.setAttribute('hidden', 'hidden');
        botao.setAttribute('aria-expanded', 'false');
      }
    });

    sino.append(botao, painel);
    acoes.append(sino);

    const sair = criarElemento('button', {
      class: 'btn btn--fantasma btn--pequeno',
      type: 'button',
      texto: 'Sair',
      style: 'color:#fff;border-color:rgba(255,255,255,.5)',
    });
    sair.addEventListener('click', async () => {
      await api.enviar('/auth/logout', 'POST');
      window.location.href = 'index.html';
    });
    acoes.append(sair);
  } else {
    acoes.append(
      criarElemento('a', { class: 'btn btn--primario btn--pequeno', href: 'login.html', texto: 'Entrar' })
    );
  }

  navegacao.append(acoes);
  destino.append(criarElemento('div', { class: 'container cabecalho__conteudo' }, [esquerda, navegacao]));
}

/**
 * Busca as notificações do usuário e desenha a lista no painel do sino.
 * A verificação de atraso acontece no servidor, então aqui só é preciso
 * ler o que veio.
 */
async function carregarNotificacoes(painel, contador) {
  painel.innerHTML = '<p class="texto-pequeno texto-suave">Carregando…</p>';

  try {
    const dados = await api.obter('/notificacoes');

    painel.innerHTML = '';
    if (dados.nao_lidas > 0) {
      contador.textContent = dados.nao_lidas > 9 ? '9+' : String(dados.nao_lidas);
      contador.removeAttribute('hidden');
    } else {
      contador.setAttribute('hidden', 'hidden');
    }

    if (dados.dados.length === 0) {
      painel.append(
        criarElemento('p', { class: 'texto-pequeno texto-suave', texto: 'Nenhuma notificação por aqui.' })
      );
      return;
    }

    for (const notificacao of dados.dados) {
      const item = criarElemento('div', {
        class: `notificacao${notificacao.lida ? '' : ' notificacao--nao-lida'}`,
      });
      item.append(criarElemento('span', { texto: notificacao.mensagem }));
      item.append(
        criarElemento('time', {
          texto: formatarDataHora(notificacao.criado_em),
          datetime: notificacao.criado_em,
        })
      );
      painel.append(item);
    }

    const marcarTodas = criarElemento('button', {
      class: 'btn btn--contorno btn--pequeno btn--bloco',
      type: 'button',
      texto: 'Marcar todas como lidas',
    });
    marcarTodas.style.marginTop = 'var(--e-3)';
    marcarTodas.addEventListener('click', async () => {
      await api.alterar('/notificacoes/lidas');
      await carregarNotificacoes(painel, contador);
    });
    painel.append(marcarTodas);
  } catch (erro) {
    painel.innerHTML = '';
    painel.append(criarElemento('p', { class: 'texto-pequeno', texto: erro.message }));
  }
}

/**
 * Atualiza o sino periodicamente. Como o sistema não usa WebSocket, o
 * navegador pergunta a cada 30 segundos se há novidades (RF18).
 */
function iniciarSino(intervalo = 30000) {
  const sino = $('.sino');
  if (!sino) return;

  const contador = $('.sino__contador', sino);
  const painel = $('.painel-sino', sino);

  const atualizar = async () => {
    try {
      const dados = await api.obter('/notificacoes');
      if (dados.nao_lidas > 0) {
        contador.textContent = dados.nao_lidas > 9 ? '9+' : String(dados.nao_lidas);
        contador.removeAttribute('hidden');
      } else {
        contador.setAttribute('hidden', 'hidden');
      }
      if (painel && !painel.hasAttribute('hidden')) {
        await carregarNotificacoes(painel, contador);
      }
    } catch (erro) {
      // Falha de rede não deve interromper a página.
      console.warn('Não foi possível atualizar as notificações:', erro.message);
    }
  };

  atualizar();
  setInterval(atualizar, intervalo);
}

/* -------------------------------------------------------------------------- */
/* Inicialização comum das páginas                                            */
/* -------------------------------------------------------------------------- */

/**
 * Executa a inicialização padrão de uma página interna:
 * carrega a sessão, monta o cabeçalho e inicia o sino.
 */
async function iniciarPagina() {
  const usuario = await carregarSessao();
  montarCabecalho(usuario);
  if (usuario) iniciarSino();
  return usuario;
}

/** Monta o rodapé com a identificação do sistema. */
function montarRodape() {
  const destino = $('#rodape');
  if (!destino) return;
  destino.className = 'rodape area-rodape';
  destino.innerHTML = `
    <div class="container linha linha--entre">
      <div>
        <strong>EmprestaLab</strong> — Sistema de empréstimos do ICET/UFAM<br>
        Trabalho da disciplina de Programação Web · 2026
      </div>
      <div>
        <a href="index.html">Vitrine pública</a> ·
        <a href="docs/03-api.md">Documentação da API</a>
      </div>
    </div>`;
}
