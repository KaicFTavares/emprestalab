/* ==========================================================================
   Vitrine pública — index.html
   Catálogo sem autenticação, com filtros e paginação.
   ========================================================================== */

'use strict';

const estado = {
  pagina: 1,
  porPagina: 12,
  busca: '',
  categoria: '',
  localizacao: '',
};

/**
 * Monta o cartão de um item.
 * Todos os textos vindos do banco passam por escaparHtml antes de entrar
 * no HTML — é a proteção contra XSS descrita no módulo comum.
 */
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
  rodape.append(
    criarElemento('span', {
      class: `selo selo--${item.disponiveis_agora > 0 ? 'verde' : 'neutro'}`,
      texto:
        item.disponiveis_agora > 0
          ? `${item.disponiveis_agora} disponível${item.disponiveis_agora > 1 ? 'is' : ''}`
          : 'Indisponível agora',
    })
  );

  const botao = criarElemento('a', {
    class: 'btn btn--contorno btn--pequeno',
    href: `login.html?destino=${encodeURIComponent(`item.html?id=${item.id}`)}`,
    texto: 'Solicitar',
  });
  rodape.append(botao);
  cartao.append(rodape);

  return cartao;
}

/** Carrega os itens da vitrine e desenha a lista. */
async function carregarVitrine() {
  const lista = $('#lista-vitrine');
  lista.innerHTML = '<p class="texto-suave">Carregando…</p>';

  const parametros = new URLSearchParams({
    pagina: String(estado.pagina),
    por_pagina: String(estado.porPagina),
  });
  if (estado.busca) parametros.set('busca', estado.busca);
  if (estado.categoria) parametros.set('categoria', estado.categoria);
  if (estado.localizacao) parametros.set('localizacao', estado.localizacao);

  try {
    const dados = await api.obter('/publico/itens', parametros.toString());

    lista.innerHTML = '';
    if (dados.dados.length === 0) {
      lista.append(
        criarElemento('div', { class: 'estado-vazio' }, [
          criarElemento('div', { class: 'estado-vazio__icone', texto: '🔍' }),
          criarElemento('p', { texto: 'Nenhum item encontrado com esses filtros.' }),
        ])
      );
    } else {
      for (const item of dados.dados) lista.append(cartaoItem(item));
    }

    desenharPaginacao($('#paginacao-vitrine'), dados.paginacao, (novaPagina) => {
      estado.pagina = novaPagina;
      carregarVitrine();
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

/** Atualiza os números da capa (indicadores do catálogo público). */
async function carregarDestaques() {
  try {
    // A vitrine pública devolve no máximo 50 itens por página, o que cobre
    // com folga o catálogo do laboratório e permite somar as unidades livres.
    const [categorias, itens] = await Promise.all([
      api.obter('/publico/categorias'),
      api.obter('/publico/itens', 'por_pagina=50'),
    ]);

    const total = itens.paginacao.total;
    const disponiveis = itens.dados.reduce((soma, item) => soma + item.disponiveis_agora, 0);

    const destaques = $('#destaques');
    destaques.innerHTML = '';
    const valores = [
      [String(total), 'itens cadastrados'],
      [String(categorias.dados.length), 'categorias'],
      [`${disponiveis}`, 'unidades disponíveis agora'],
    ];
    for (const [valor, rotulo] of valores) {
      destaques.append(
        criarElemento('div', { class: 'destaque' }, [
          criarElemento('strong', { texto: valor }),
          criarElemento('span', { texto: rotulo }),
        ])
      );
    }
  } catch (erro) {
    console.warn('Não foi possível carregar os destaques:', erro.message);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await carregarSessao();
  montarCabecalho(usuarioAtual);
  montarRodape();

  // Categorias no filtro
  try {
    const categorias = await api.obter('/publico/categorias');
    const select = $('#v-categoria');
    for (const categoria of categorias.dados) {
      select.append(
        criarElemento('option', { value: String(categoria.id), texto: categoria.nome })
      );
    }
  } catch (erro) {
    console.warn('Categorias indisponíveis:', erro.message);
  }

  $('#form-filtros-vitrine').addEventListener('submit', (evento) => {
    evento.preventDefault();
    estado.busca = $('#v-busca').value.trim();
    estado.categoria = $('#v-categoria').value;
    estado.localizacao = $('#v-localizacao').value.trim();
    estado.pagina = 1;
    carregarVitrine();
  });

  await Promise.all([carregarVitrine(), carregarDestaques()]);
});
