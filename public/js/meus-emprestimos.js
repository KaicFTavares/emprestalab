/* ==========================================================================
   Meus empréstimos — meus-emprestimos.html
   Lista os pedidos do usuário, separa o que está em andamento do histórico
   e permite cancelar uma solicitação que ainda não foi retirada.
   ========================================================================== */

'use strict';

const STATUS_EM_ANDAMENTO = ['SOLICITADO', 'APROVADO', 'RETIRADO'];

/** Monta o cartão de um empréstimo. */
function cartaoEmprestimo(emprestimo) {
  const cartao = criarElemento('article', { class: 'cartao cartao--compacto' });

  const cabecalho = criarElemento('div', { class: 'cartao__cabecalho' });

  const titulo = criarElemento('div');
  const nome = criarElemento('h3', { class: 'cartao__titulo' });
  nome.append(criarElemento('span', { html: escaparHtml(emprestimo.item_nome) }));
  titulo.append(nome);
  titulo.append(
    criarElemento('span', {
      class: 'texto-pequeno texto-suave',
      texto: `📍 ${emprestimo.localizacao}`,
    })
  );

  cabecalho.append(titulo);

  // O selo mostra o atraso quando existe, porque é a informação mais
  // urgente para quem tem item emprestado.
  const extra = emprestimo.atrasado ? `${Math.abs(emprestimo.dias_restantes)} dia(s) de atraso` : '';
  cabecalho.append(criarElemento('span', { html: seloDeStatus(emprestimo.status, extra) }));
  cartao.append(cabecalho);

  const datas = criarElemento('div', { class: 'linha', style: 'gap: var(--e-4)' });

  const colunas = [
    ['Solicitado em', formatarData(emprestimo.data_solicitacao)],
    ['Retirada', formatarData(emprestimo.data_inicio_prevista)],
    ['Devolução prevista', formatarData(emprestimo.data_prevista)],
  ];

  if (emprestimo.data_retirada) {
    colunas.push(['Retirado em', formatarData(emprestimo.data_retirada)]);
  }
  if (emprestimo.data_devolucao) {
    colunas.push(['Devolvido em', formatarData(emprestimo.data_devolucao)]);
  }
  if (emprestimo.status === 'RETIRADO') {
    colunas.push(['Prazo', textoPrazo(emprestimo.data_prevista)]);
  }

  for (const [rotulo, valor] of colunas) {
    datas.append(
      criarElemento('div', {}, [
        criarElemento('span', { class: 'item-cartao__meta', texto: rotulo }),
        criarElemento('div', { texto: valor, style: 'font-weight: 700' }),
      ])
    );
  }

  cartao.append(datas);

  if (emprestimo.observacao) {
    cartao.append(
      criarElemento('p', {
        class: 'texto-pequeno',
        texto: `Observação do administrador: ${emprestimo.observacao}`,
        style: 'margin-top: var(--e-2)',
      })
    );
  }

  // Cancelamento só faz sentido antes da retirada.
  if (emprestimo.status === 'SOLICITADO' || emprestimo.status === 'APROVADO') {
    const acoes = criarElemento('div', { class: 'linha linha--fim', style: 'margin-top: var(--e-3)' });
    const botao = criarElemento('button', {
      class: 'btn btn--fantasma btn--pequeno',
      type: 'button',
      texto: 'Cancelar pedido',
    });

    botao.addEventListener('click', async () => {
      const confirmado = window.confirm(
        `Tem certeza que deseja cancelar o pedido do item "${emprestimo.item_nome}"?`
      );
      if (!confirmado) return;

      botao.disabled = true;
      try {
        await api.alterar(`/emprestimos/${emprestimo.id}/cancelar`);
        mostrarToast('Pedido cancelado.');
        carregarEmprestimos();
      } catch (erro) {
        mostrarErro(erro);
        botao.disabled = false;
      }
    });

    acoes.append(botao);
    cartao.append(acoes);
  }

  return cartao;
}

/** Carrega os empréstimos e distribui entre "em andamento" e "histórico". */
async function carregarEmprestimos() {
  const ativos = $('#lista-ativos');
  const historico = $('#lista-historico');
  const areaErro = $('#area-erro');

  ativos.innerHTML = '<p class="texto-suave">Carregando…</p>';
  historico.innerHTML = '';
  areaErro.innerHTML = '';

  try {
    const dados = await api.obter('/emprestimos/meus');
    const emprestimos = dados.dados;

    const emAndamento = emprestimos.filter((e) => STATUS_EM_ANDAMENTO.includes(e.status));
    const encerrados = emprestimos.filter((e) => !STATUS_EM_ANDAMENTO.includes(e.status));

    ativos.innerHTML = '';
    if (emAndamento.length === 0) {
      ativos.append(
        criarElemento('div', { class: 'estado-vazio' }, [
          criarElemento('div', { class: 'estado-vazio__icone', texto: '📋' }),
          criarElemento('p', { texto: 'Você não tem nenhum empréstimo em andamento.' }),
          criarElemento('a', { class: 'btn btn--primario', href: 'catalogo.html', texto: 'Ver catálogo' }),
        ])
      );
    } else {
      for (const emprestimo of emAndamento) ativos.append(cartaoEmprestimo(emprestimo));
    }

    historico.innerHTML = '';
    if (encerrados.length === 0) {
      historico.append(criarElemento('p', { class: 'texto-suave', texto: 'Seu histórico está vazio.' }));
    } else {
      for (const emprestimo of encerrados) historico.append(cartaoEmprestimo(emprestimo));
    }
  } catch (erro) {
    ativos.innerHTML = '';
    areaErro.append(criarElemento('div', { class: 'aviso aviso--erro', texto: erro.message }));
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await exigirLogin('meus-emprestimos.html');
  if (!usuario) return;

  montarCabecalho(usuario);
  montarRodape();

  await carregarEmprestimos();
});
