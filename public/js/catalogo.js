/* ==========================================================================
   Catálogo — catalogo.html
   Busca, filtros e paginação do catálogo de itens.
   ========================================================================== */

'use strict';

const estadoCatalogo = {
  pagina: 1,
  porPagina: 12,
  busca: '',
  categoriaId: '',
  localizacao: '',
  disponivel: '',
};

/** Cartão de um item, com o selo de disponibilidade e o atalho para o detalhe. */
function cartaoItem(item) {
  const cartao = criarElemento('article', { class: 'cartao item-cartao' });

  cartao.append(criarElemento('span', { class: 'item-cartao__meta', texto: item.categoria }));

  const nome = criarElemento('h3', { class: 'item-cartao__nome' });
  nome.append(criarElemento('span', { html: escaparHtml(item.nome) }));
  cartao.append(nome);

  cartao.append(
    criarElemento('p', { class: 'item-cartao__descricao', texto: item.descricao || 'Sem descrição.' })
  );

  cartao.append(
    criarElemento('span', { class: 'item-cartao__meta', texto: `📍 ${item.localizacao}` })
  );

  const rodape = criarElemento('div', { class: 'item-cartao__rodape' });

  const disponiveis = Number(item.disponiveis_agora);
  rodape.append(
    criarElemento('span', {
      class: `selo selo--${disponiveis > 0 ? 'verde' : 'neutro'}`,
      texto:
        disponiveis > 0
          ? `${disponiveis} de ${item.quantidade_total} disponível${disponiveis > 1 ? 'is' : ''}`
          : 'Indisponível agora',
    })
  );

  rodape.append(
    criarElemento('a', {
      class: 'btn btn--contorno btn--pequeno',
      href: `item.html?id=${item.id}`,
      texto: 'Ver detalhes',
    })
  );

  cartao.append(rodape);
  return cartao;
}

/** Carrega os itens com os filtros atuais e desenha a lista. */
async function carregarCatalogo() {
  const lista = $('#lista');
  lista.innerHTML = '<p class="texto-suave">Carregando…</p>';

  const parametros = new URLSearchParams({
    pagina: String(estadoCatalogo.pagina),
    por_pagina: String(estadoCatalogo.porPagina),
  });
  if (estadoCatalogo.busca) parametros.set('busca', estadoCatalogo.busca);
  if (estadoCatalogo.categoriaId) parametros.set('categoria_id', estadoCatalogo.categoriaId);
  if (estadoCatalogo.localizacao) parametros.set('localizacao', estadoCatalogo.localizacao);
  if (estadoCatalogo.disponivel) parametros.set('disponivel', estadoCatalogo.disponivel);

  try {
    const dados = await api.obter('/itens', parametros.toString());

    lista.innerHTML = '';
    $('#resumo').textContent = `${dados.paginacao.total} item(ns) encontrado(s).`;

    if (dados.dados.length === 0) {
      lista.append(
        criarElemento('div', { class: 'estado-vazio' }, [
          criarElemento('div', { class: 'estado-vazio__icone', texto: '📦' }),
          criarElemento('p', { texto: 'Nenhum item encontrado com esses filtros.' }),
        ])
      );
    } else {
      for (const item of dados.dados) lista.append(cartaoItem(item));
    }

    desenharPaginacao($('#paginacao'), dados.paginacao, (novaPagina) => {
      estadoCatalogo.pagina = novaPagina;
      carregarCatalogo();
    });
  } catch (erro) {
    lista.innerHTML = '';
    lista.append(criarElemento('p', { class: 'aviso aviso--erro', texto: erro.message }));
  }
}

/**
 * Botões de paginação. Só aparecem quando existe mais de uma página, para
 * não poluir a tela.
 */
function desenharPaginacao(contêiner, paginacao, aoMudar) {
  contêiner.innerHTML = '';
  if (paginacao.total_paginas <= 1) return;

  const anterior = criarElemento('button', {
    class: 'btn btn--fantasma btn--pequeno',
    type: 'button',
    texto: '← Anterior',
  });
  anterior.disabled = paginacao.pagina <= 1;
  anterior.addEventListener('click', () => aoMudar(paginacao.pagina - 1));

  const proxima = criarElemento('button', {
    class: 'btn btn--fantasma btn--pequeno',
    type: 'button',
    texto: 'Próxima →',
  });
  proxima.disabled = paginacao.pagina >= paginacao.total_paginas;
  proxima.addEventListener('click', () => aoMudar(paginacao.pagina + 1));

  contêiner.append(
    anterior,
    criarElemento('span', {
      texto: `Página ${paginacao.pagina} de ${paginacao.total_paginas} · ${paginacao.total} itens`,
    }),
    proxima
  );
}

/** Preenche os filtros de categoria e localização com os valores do servidor. */
async function carregarFiltros() {
  try {
    const [categorias, localizacoes] = await Promise.all([
      api.obter('/categorias'),
      api.obter('/itens/localizacoes'),
    ]);

    const selectCategoria = $('#categoria');
    for (const categoria of categorias.dados) {
      selectCategoria.append(
        criarElemento('option', {
          value: String(categoria.id),
          texto: `${categoria.nome} (${categoria.total_itens})`,
        })
      );
    }

    const selectLocalizacao = $('#localizacao');
    for (const local of localizacoes.dados) {
      selectLocalizacao.append(criarElemento('option', { value: local, texto: local }));
    }
  } catch (erro) {
    console.warn('Não foi possível carregar os filtros:', erro.message);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await exigirLogin('catalogo.html');
  if (!usuario) return;

  montarCabecalho(usuario);
  montarRodape();

  $('#form-filtros').addEventListener('submit', (evento) => {
    evento.preventDefault();
    estadoCatalogo.busca = $('#busca').value.trim();
    estadoCatalogo.categoriaId = $('#categoria').value;
    estadoCatalogo.localizacao = $('#localizacao').value;
    estadoCatalogo.disponivel = $('#disponivel').value;
    estadoCatalogo.pagina = 1;
    carregarCatalogo();
  });

  await carregarFiltros();
  await carregarCatalogo();
});
