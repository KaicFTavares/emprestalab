/* ==========================================================================
   EmprestaLab — notificações e inicialização comum
   --------------------------------------------------------------------------
   Sino com polling de 30 segundos, marcação de leitura e rodapé.
   ========================================================================== */

'use strict';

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
      try {
        await api.alterar('/notificacoes/lidas');
        await carregarNotificacoes(painel, contador);
      } catch (erro) {
        mostrarErro(erro);
      }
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
        <a href="catalogo.html">Catálogo</a>
      </div>
    </div>`;
}
