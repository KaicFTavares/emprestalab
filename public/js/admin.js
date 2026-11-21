/* ==========================================================================
   Administração — admin.html
   Fila de solicitações, cadastro de itens e de categorias.

   Todas as ações usam a mesma sequência: confirmar no servidor, recarregar
   a lista e avisar o usuário com uma mensagem temporária.
   ========================================================================== */

'use strict';

const ESTADOS_ITEM = ['NOVO', 'BOM', 'REGULAR', 'RUIM'];
const ESTADOS_DEVOLUCAO = ['NOVO', 'BOM', 'REGULAR', 'RUIM'];

let categoriasDoFormulario = [];

/* -------------------------------------------------------------------------- */
/* Diálogo genérico                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Abre o diálogo com um formulário.
 * `campos` é uma lista de {nome, rotulo, tipo, valor, opcoes, obrigatorio}.
 */
function abrirDialogo(titulo, campos, aoEnviar) {
  const fundo = $('#dialogo-fundo');
  const conteudo = $('#dialogo-conteudo');

  $('#dialogo-titulo').textContent = titulo;
  conteudo.innerHTML = '';

  const form = criarElemento('form', { id: 'form-dialogo' });

  for (const campo of campos) {
    const container = criarElemento('div', { class: 'campo' });
    const entradaId = `campo-${campo.nome}`;

    container.append(
      criarElemento('label', { for: entradaId, texto: campo.rotulo })
    );

    let entrada;
    if (campo.tipo === 'select') {
      entrada = criarElemento('select', { id: entradaId, name: campo.nome });
      for (const opcao of campo.opcoes) {
        entrada.append(
          criarElemento('option', {
            value: String(opcao.valor),
            texto: opcao.texto,
            selected: String(campo.valor) === String(opcao.valor) ? 'selected' : null,
          })
        );
      }
    } else {
      entrada = criarElemento('input', {
        id: entradaId,
        name: campo.nome,
        type: campo.tipo || 'text',
        value: campo.valor ?? '',
        placeholder: campo.dica || '',
        min: campo.minimo || null,
        max: campo.maximo || null,
      });
    }

    container.append(entrada);
    form.append(container);
  }

  const areaErro = criarElemento('div', { hidden: 'hidden' });
  form.append(areaErro);

  const acoes = criarElemento('div', { class: 'linha linha--fim' });
  const cancelar = criarElemento('button', {
    class: 'btn btn--fantasma',
    type: 'button',
    texto: 'Cancelar',
  });
  const salvar = criarElemento('button', { class: 'btn btn--primario', type: 'submit', texto: 'Salvar' });
  acoes.append(cancelar, salvar);
  form.append(acoes);

  conteudo.append(form);
  fundo.removeAttribute('hidden');

  const fechar = () => fundo.setAttribute('hidden', 'hidden');
  cancelar.addEventListener('click', fechar);
  $('#dialogo-fechar').addEventListener('click', fechar);

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    areaErro.setAttribute('hidden', 'hidden');
    salvar.disabled = true;

    const valores = {};
    for (const campo of campos) valores[campo.nome] = $(`#campo-${campo.nome}`).value;

    try {
      await aoEnviar(valores);
      fechar();
    } catch (erro) {
      areaErro.removeAttribute('hidden');
      areaErro.innerHTML = '';
      areaErro.append(
        criarElemento('div', { class: 'aviso aviso--erro', texto: erro.message })
      );
    } finally {
      salvar.disabled = false;
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Fila de solicitações                                                       */
/* -------------------------------------------------------------------------- */

/** Botões de ação de um empréstimo, conforme o status atual. */
function acoesDoEmprestimo(emprestimo) {
  const container = criarElemento('div', { class: 'linha' });

  const adicionar = (texto, classe, aoClicar) => {
    const botao = criarElemento('button', {
      class: `btn ${classe} btn--pequeno`,
      type: 'button',
      texto,
    });
    botao.addEventListener('click', aoClicar);
    container.append(botao);
  };

  if (emprestimo.status === 'SOLICITADO') {
    adicionar('Aprovar', 'btn--primario', async () => {
      try {
        await api.alterar(`/emprestimos/${emprestimo.id}/aprovar`);
        mostrarToast('Solicitação aprovada.');
        carregarFila();
      } catch (erro) {
        mostrarErro(erro);
      }
    });

    adicionar('Recusar', 'btn--perigo', () => {
      abrirDialogo(
        `Recusar pedido de ${emprestimo.item_nome}`,
        [
          {
            nome: 'motivo',
            rotulo: 'Motivo da recusa',
            tipo: 'text',
            dica: 'O aluno vai ler esta mensagem',
          },
        ],
        async (valores) => {
          await api.alterar(`/emprestimos/${emprestimo.id}/recusar`, { motivo: valores.motivo });
          mostrarToast('Solicitação recusada.');
          carregarFila();
        }
      );
    });
  }

  if (emprestimo.status === 'APROVADO') {
    adicionar('Registrar retirada', 'btn--secundario', async () => {
      try {
        await api.alterar(`/emprestimos/${emprestimo.id}/retirar`);
        mostrarToast('Retirada registrada.');
        carregarFila();
      } catch (erro) {
        mostrarErro(erro);
      }
    });
  }

  if (emprestimo.status === 'RETIRADO') {
    adicionar('Registrar devolução', 'btn--secundario', () => {
      abrirDialogo(
        `Devolução de ${emprestimo.item_nome}`,
        [
          {
            nome: 'estado',
            rotulo: 'Estado de conservação',
            tipo: 'select',
            valor: 'BOM',
            opcoes: ESTADOS_DEVOLUCAO.map((estado) => ({ valor: estado, texto: estado })),
          },
          {
            nome: 'observacao',
            rotulo: 'Observação',
            tipo: 'text',
            dica: 'Obrigatória se o item não voltou em bom estado',
          },
        ],
        async (valores) => {
          await api.alterar(`/emprestimos/${emprestimo.id}/devolver`, {
            estado: valores.estado,
            observacao: valores.observacao,
          });
          mostrarToast('Devolução registrada.');
          carregarFila();
        }
      );
    });
  }

  return container;
}

/** Carrega e desenha a fila de solicitações. */
async function carregarFila() {
  const corpo = $('#tabela-fila tbody');
  corpo.innerHTML = '<tr><td colspan="6">Carregando…</td></tr>';

  const status = $('#filtro-status').value;
  const parametros = new URLSearchParams({ por_pagina: '50' });
  if (status) parametros.set('status', status);

  try {
    const dados = await api.obter('/emprestimos', parametros.toString());
    corpo.innerHTML = '';

    if (dados.dados.length === 0) {
      corpo.append(
        criarElemento('tr', {}, [
          criarElemento('td', { colspan: '6', texto: 'Nenhum empréstimo com esse status.' }),
        ])
      );
      return;
    }

    for (const emprestimo of dados.dados) {
      const linha = criarElemento('tr');

      linha.append(criarElemento('td', { texto: emprestimo.usuario_nome }));
      linha.append(criarElemento('td', { texto: emprestimo.item_nome }));
      linha.append(criarElemento('td', { texto: formatarData(emprestimo.data_inicio_prevista) }));
      linha.append(criarElemento('td', { texto: formatarData(emprestimo.data_prevista) }));

      const celulaStatus = criarElemento('td');
      celulaStatus.append(
        criarElemento('span', { html: seloDeStatus(emprestimo.status, emprestimo.atrasado ? 'atrasado' : '') })
      );
      linha.append(celulaStatus);

      const celulaAcoes = criarElemento('td');
      celulaAcoes.append(acoesDoEmprestimo(emprestimo));
      linha.append(celulaAcoes);

      corpo.append(linha);
    }
  } catch (erro) {
    corpo.innerHTML = '';
    const linha = criarElemento('tr');
    linha.append(criarElemento('td', { colspan: '6', texto: erro.message }));
    corpo.append(linha);
  }
}

/* -------------------------------------------------------------------------- */
/* Itens                                                                       */
/* -------------------------------------------------------------------------- */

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
      { nome: 'categoria_id', rotulo: 'Categoria', tipo: 'select', valor: item?.categoria_id ?? opcoesCategorias[0]?.valor, opcoes: opcoesCategorias },
      { nome: 'localizacao', rotulo: 'Localização', tipo: 'text', valor: item?.localizacao, dica: 'Ex.: Lab. de Robótica' },
      { nome: 'quantidade_total', rotulo: 'Quantidade de unidades', tipo: 'number', valor: item?.quantidade_total ?? 1, minimo: '0' },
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

/** Carrega a lista de itens (inclui os inativos, para o histórico). */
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
      linha.append(criarElemento('td', { texto: item.nome }));
      linha.append(criarElemento('td', { texto: item.categoria }));
      linha.append(criarElemento('td', { texto: item.localizacao }));
      linha.append(criarElemento('td', { texto: String(item.quantidade_total) }));
      linha.append(criarElemento('td', { texto: String(item.disponiveis_agora) }));

      const celulaEstado = criarElemento('td');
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

      const celulaAcoes = criarElemento('td');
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
      linha.append(criarElemento('td', { texto: categoria.nome }));
      linha.append(criarElemento('td', { texto: categoria.descricao || '—' }));
      linha.append(criarElemento('td', { texto: String(categoria.total_itens) }));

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

      const celulaAcoes = criarElemento('td');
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

/* -------------------------------------------------------------------------- */
/* Abas e inicialização                                                       */
/* -------------------------------------------------------------------------- */

function trocarAba(nome) {
  const painelFila = $('#painel-fila');
  const painelItens = $('#painel-itens');
  const painelCategorias = $('#painel-categorias');

  painelFila.hidden = nome !== 'fila';
  painelItens.hidden = nome !== 'itens';
  painelCategorias.hidden = nome !== 'categorias';

  const botoes = { fila: $('#aba-fila'), itens: $('#aba-itens'), categorias: $('#aba-categorias') };
  for (const [chave, botao] of Object.entries(botoes)) {
    botao.className = chave === nome ? 'btn btn--primario' : 'btn btn--contorno';
    botao.setAttribute('aria-selected', String(chave === nome));
  }

  if (nome === 'fila') carregarFila();
  if (nome === 'itens') carregarItens();
  if (nome === 'categorias') carregarCategorias();
}

document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await exigirLogin('admin.html');
  if (!usuario) return;

  if (usuario.perfil !== 'ADMIN') {
    document.querySelector('.pagina').innerHTML =
      '<div class="cartao"><div class="aviso aviso--erro">Esta área é exclusiva do perfil administrador.</div></div>';
    return;
  }

  montarCabecalho(usuario);
  montarRodape();

  $('#aba-fila').addEventListener('click', () => trocarAba('fila'));
  $('#aba-itens').addEventListener('click', () => trocarAba('itens'));
  $('#aba-categorias').addEventListener('click', () => trocarAba('categorias'));

  $('#botao-atualizar-fila').addEventListener('click', carregarFila);
  $('#filtro-status').addEventListener('change', carregarFila);
  $('#botao-novo-item').addEventListener('click', () => abrirFormularioItem(null));
  $('#botao-nova-categoria').addEventListener('click', () => abrirFormularioCategoria(null));

  await carregarCategorias();
  await carregarFila();
});
