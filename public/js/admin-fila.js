/* ==========================================================================
   EmprestaLab — fila de solicitações da administração
   ========================================================================== */

'use strict';

const ESTADOS_DEVOLUCAO = ['NOVO', 'BOM', 'REGULAR', 'RUIM'];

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

      linha.append(criarElemento('td', { texto: emprestimo.usuario_nome, 'data-rotulo': 'Aluno' }));
      linha.append(criarElemento('td', { texto: emprestimo.item_nome, 'data-rotulo': 'Item' }));
      linha.append(
        criarElemento('td', {
          texto: formatarData(emprestimo.data_inicio_prevista),
          'data-rotulo': 'Retirada',
        })
      );
      linha.append(
        criarElemento('td', {
          texto: formatarData(emprestimo.data_prevista),
          'data-rotulo': 'Devolução',
        })
      );

      const celulaStatus = criarElemento('td', { 'data-rotulo': 'Status' });
      celulaStatus.append(
        criarElemento('span', { html: seloDeStatus(emprestimo.status, emprestimo.atrasado ? 'atrasado' : '') })
      );
      linha.append(celulaStatus);

      const celulaAcoes = criarElemento('td', { 'data-rotulo': 'Ações' });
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
