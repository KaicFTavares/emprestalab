/* ==========================================================================
   EmprestaLab — sessão e cabeçalho
   --------------------------------------------------------------------------
   Descobre o usuário logado e monta a navegação comum às páginas.
   ========================================================================== */

'use strict';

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
  const caminhoAtual = window.location.pathname
    .replace(/\/$/, '')
    .replace(/\.html$/, '');

  for (const link of links) {
    const paginaAtual = caminhoAtual.endsWith(link.href.replace(/\.html$/, ''));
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
