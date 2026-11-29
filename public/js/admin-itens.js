/* ==========================================================================
   EmprestaLab — cadastro de itens e categorias
   ========================================================================== */

'use strict';

const ESTADOS_ITEM = ['NOVO', 'BOM', 'REGULAR', 'RUIM'];
let categoriasDoFormulario = [];

/** Abre o formulário de cadastro ou edição de item. */
function abrirFormularioItem(item) {
  const opcoesCategorias = categoriasDoFormulario.map((categoria) => ({
    valor: categoria.id,
    texto: categoria.nome,
  }));

  abrirDialogo(
    item ? `Editar ${item.nome}` : 'Novo item',
    [
      { nome: 'nome', rotulo: 'Nome do item', tipo: 'text', valor: item?.nome },
      { nome: 'descricao', rotulo: 'Descrição', tipo: 'text', valor: item?.descricao },
      {
        nome: 'categoria_id',
        rotulo: 'Categoria',
        tipo: 'select',
        valor: item?.categoria_id ?? opcoesCategorias[0]?.valor,
        opcoes: opcoesCategorias,
      },
      {
        nome: 'localizacao',
        rotulo: 'Localização',
        tipo: 'text',
        valor: item?.localizacao,
        dica: 'Ex.: Lab. de Robótica',
      },
      {
        nome: 'quantidade_total',
        rotulo: 'Quantidade de unidades',
        tipo: 'number',
        valor: item?.quantidade_total ?? 1,
        minimo: '0',
      },
      {
        nome: 'estado',
        rotulo: 'Estado de conservação',
        tipo: 'select',
        valor: item?.estado ?? 'BOM',
        opcoes: ESTADOS_ITEM.map((estado) => ({ valor: estado, texto: estado })),
      },
    ],
    async (valores) => {
      const corpo = {
        nome: valores.nome,
        descricao: valores.descricao,
        categoria_id: Number(valores.categoria_id),
        localizacao: valores.localizacao,
        quantidade_total: Number(valores.quantidade_total),
        estado: valores.estado,
      };

      if (item) {
        await api.atualizar(`/itens/${item.id}`, corpo);
        mostrarToast('Item atualizado.');
      } else {
        await api.criar('/itens', corpo);
        mostrarToast('Item cadastrado.');
      }
      await Promise.all([carregarItens(), carregarCategorias()]);
    }
  );
}

/** Carrega a lista de itens ativos do catálogo. */
async function carregarItens() {
  const corpo = $('#tabela-itens tbody');
  corpo.innerHTML = '<tr><td colspan="7">Carregando…</td></tr>';

  try {
    const dados = await api.obter('/itens', 'por_pagina=50');
    corpo.innerHTML = '';

    if (dados.dados.length === 0) {
      corpo.append(
        criarElemento('tr', {}, [
          criarElemento('td', { colspan: '7', texto: 'Nenhum item cadastrado.' }),
        ])
      );
      return;
    }

    for (const item of dados.dados) {
      const linha = criarElemento('tr');
      linha.append(criarElemento('td', { texto: item.nome, 'data-rotulo': 'Nome' }));
      linha.append(criarElemento('td', { texto: item.categoria, 'data-rotulo': 'Categoria' }));
      linha.append(criarElemento('td', { texto: item.localizacao, 'data-rotulo': 'Localização' }));
      linha.append(
        criarElemento('td', { texto: String(item.quantidade_total), 'data-rotulo': 'Qtd.' })
      );
      linha.append(
        criarElemento('td', { texto: String(item.disponiveis_agora), 'data-rotulo': 'Disponíveis' })
      );

      const celulaEstado = criarElemento('td', { 'data-rotulo': 'Estado' });
      celulaEstado.append(criarElemento('span', { class: 'selo selo--neutro', texto: item.estado }));
      linha.append(celulaEstado);

      const acoes = criarElemento('div', { class: 'linha' });

      const editar = criarElemento('button', {
        class: 'btn btn--contorno btn--pequeno',
        type: 'button',
        texto: 'Editar',
      });
      editar.addEventListener('click', () => abrirFormularioItem(item));
      acoes.append(editar);

      const desativar = criarElemento('button', {
        class: 'btn btn--fantasma btn--pequeno',
        type: 'button',
        texto: 'Desativar',
      });
      desativar.addEventListener('click', async () => {
        const confirmado = window.confirm(
          `Desativar "${item.nome}"? Ele sai do catálogo, mas o histórico é preservado.`
        );
        if (!confirmado) return;
        try {
          await api.remover(`/itens/${item.id}`);
          mostrarToast('Item desativado.');
          carregarItens();
        } catch (erro) {
          mostrarErro(erro);
        }
      });
      acoes.append(desativar);

      const celulaAcoes = criarElemento('td', { 'data-rotulo': 'Ações' });
      celulaAcoes.append(acoes);
      linha.append(celulaAcoes);

      corpo.append(linha);
    }
  } catch (erro) {
    corpo.innerHTML = '';
    const linha = criarElemento('tr');
    linha.append(criarElemento('td', { colspan: '7', texto: erro.message }));
    corpo.append(linha);
  }
}

/* -------------------------------------------------------------------------- */
/* Categorias                                                                  */
/* -------------------------------------------------------------------------- */

function abrirFormularioCategoria(categoria) {
  abrirDialogo(
    categoria ? `Editar ${categoria.nome}` : 'Nova categoria',
    [
      { nome: 'nome', rotulo: 'Nome', tipo: 'text', valor: categoria?.nome },
      { nome: 'descricao', rotulo: 'Descrição', tipo: 'text', valor: categoria?.descricao },
    ],
    async (valores) => {
      if (categoria) {
        await api.atualizar(`/categorias/${categoria.id}`, valores);
        mostrarToast('Categoria atualizada.');
      } else {
        await api.criar('/categorias', valores);
        mostrarToast('Categoria criada.');
      }
      await Promise.all([carregarCategorias(), carregarItens()]);
    }
  );
}

async function carregarCategorias() {
  const corpo = $('#tabela-categorias tbody');
  corpo.innerHTML = '<tr><td colspan="4">Carregando…</td></tr>';

  try {
    const dados = await api.obter('/categorias');
    categoriasDoFormulario = dados.dados;
    corpo.innerHTML = '';

    for (const categoria of dados.dados) {
      const linha = criarElemento('tr');
      linha.append(criarElemento('td', { texto: categoria.nome, 'data-rotulo': 'Nome' }));
      linha.append(
        criarElemento('td', { texto: categoria.descricao || '—', 'data-rotulo': 'Descrição' })
      );
      linha.append(
        criarElemento('td', { texto: String(categoria.total_itens), 'data-rotulo': 'Itens' })
      );

      const acoes = criarElemento('div', { class: 'linha' });

      const editar = criarElemento('button', {
        class: 'btn btn--contorno btn--pequeno',
        type: 'button',
        texto: 'Editar',
      });
      editar.addEventListener('click', () => abrirFormularioCategoria(categoria));
      acoes.append(editar);

      const remover = criarElemento('button', {
        class: 'btn btn--fantasma btn--pequeno',
        type: 'button',
        texto: 'Excluir',
      });
      remover.addEventListener('click', async () => {
        const confirmado = window.confirm(`Excluir a categoria "${categoria.nome}"?`);
        if (!confirmado) return;
        try {
          await api.remover(`/categorias/${categoria.id}`);
          mostrarToast('Categoria excluída.');
          await Promise.all([carregarCategorias(), carregarItens()]);
        } catch (erro) {
          mostrarErro(erro);
        }
      });
      acoes.append(remover);

      const celulaAcoes = criarElemento('td', { 'data-rotulo': 'Ações' });
      celulaAcoes.append(acoes);
      linha.append(celulaAcoes);

      corpo.append(linha);
    }
  } catch (erro) {
    corpo.innerHTML = '';
    const linha = criarElemento('tr');
    linha.append(criarElemento('td', { colspan: '4', texto: erro.message }));
    corpo.append(linha);
  }
}
