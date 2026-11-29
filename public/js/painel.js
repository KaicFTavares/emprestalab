/* ==========================================================================
   Painel de indicadores — painel.html
   Mostra os números do laboratório: o que está em uso, o que está atrasado
   e quais itens concentram a demanda.
   ========================================================================== */

'use strict';

/** Desenha um cartão de indicador (valor grande + rótulo). */
function cartaoIndicador(valor, rotulo, variante = '') {
  return criarElemento('div', { class: `indicador ${variante}` }, [
    criarElemento('div', { class: 'indicador__valor', texto: String(valor) }),
    criarElemento('div', { class: 'indicador__rotulo', texto: rotulo }),
  ]);
}

/**
 * Desenha uma lista de barras proporcionais.
 * A maior barra serve de referência (100%) — é o que permite comparar
 * itens e localizações de imediato.
 */
function desenharBarras(destino, itens, rotuloChave, valorChave) {
  destino.innerHTML = '';

  if (itens.length === 0) {
    destino.append(criarElemento('p', { class: 'texto-suave', texto: 'Sem dados ainda.' }));
    return;
  }

  const maior = Math.max(...itens.map((item) => Number(item[valorChave])));

  for (const item of itens) {
    const valor = Number(item[valorChave]);
    const percentual = maior > 0 ? Math.round((valor / maior) * 100) : 0;

    const linha = criarElemento('div', { class: 'barra' });
    linha.append(criarElemento('span', { texto: item[rotuloChave] }));
    linha.append(criarElemento('strong', { texto: String(valor) }));

    const trilho = criarElemento('div', { class: 'barra__trilho' });
    const preenchimento = criarElemento('div', { class: 'barra__preenchimento' });
    preenchimento.style.width = `${percentual}%`;
    trilho.append(preenchimento);
    linha.append(trilho);

    destino.append(linha);
  }
}

/** Carrega os indicadores e desenha o painel inteiro. */
async function carregarPainel() {
  const area = $('#area-erro');

  try {
    const dados = (await api.obter('/painel/resumo')).dados;
    const resumo = dados.resumo;

    area.innerHTML = '';

    const indicadores = $('#indicadores');
    indicadores.innerHTML = '';
    indicadores.append(
      cartaoIndicador(resumo.ativos, 'Empréstimos ativos (itens fora do laboratório)', ''),
      cartaoIndicador(resumo.atrasados, 'Empréstimos em atraso', resumo.atrasados > 0 ? 'indicador--alerta' : ''),
      cartaoIndicador(resumo.solicitacoes_pendentes, 'Solicitações aguardando resposta', 'indicador--atencao'),
      cartaoIndicador(resumo.itens_cadastrados, 'Itens cadastrados', 'indicador--neutro'),
      cartaoIndicador(resumo.devolvidos_no_mes, 'Devoluções neste mês', 'indicador--neutro'),
      cartaoIndicador(resumo.alunos, 'Alunos cadastrados', 'indicador--neutro')
    );

    desenharBarras($('#mais-usados'), dados.mais_usados, 'nome', 'emprestimos');
    desenharBarras($('#por-localizacao'), dados.por_localizacao, 'localizacao', 'emprestimos');

    const corpo = $('#tabela-atrasados tbody');
    corpo.innerHTML = '';

    if (dados.emprestimos_atrasados.length === 0) {
      corpo.append(
        criarElemento('tr', {}, [
          criarElemento('td', { colspan: '6', texto: 'Nenhum empréstimo em atraso.' }),
        ])
      );
    } else {
      for (const emprestimo of dados.emprestimos_atrasados) {
        const linha = criarElemento('tr');
        linha.append(criarElemento('td', { texto: emprestimo.usuario_nome, 'data-rotulo': 'Aluno' }));
        linha.append(
          criarElemento('td', {
            texto: formatarCpf(emprestimo.usuario_cpf),
            'data-rotulo': 'Contato',
          })
        );
        linha.append(criarElemento('td', { texto: emprestimo.item_nome, 'data-rotulo': 'Item' }));
        linha.append(
          criarElemento('td', { texto: emprestimo.localizacao, 'data-rotulo': 'Localização' })
        );
        linha.append(
          criarElemento('td', {
            texto: formatarData(emprestimo.data_prevista),
            'data-rotulo': 'Devolução prevista',
          })
        );

        const celulaDias = criarElemento('td', { 'data-rotulo': 'Dias de atraso' });
        celulaDias.append(
          criarElemento('span', {
            class: 'selo selo--vermelho',
            texto: `${emprestimo.dias_atraso} dia(s)`,
          })
        );
        linha.append(celulaDias);

        corpo.append(linha);
      }
    }
  } catch (erro) {
    area.innerHTML = '';
    area.append(criarElemento('div', { class: 'aviso aviso--erro', texto: erro.message }));
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await exigirLogin('painel.html');
  if (!usuario) return;

  if (usuario.perfil !== 'ADMIN') {
    document.querySelector('.pagina').innerHTML =
      '<div class="cartao"><div class="aviso aviso--erro">Esta área é exclusiva do perfil administrador.</div></div>';
    return;
  }

  montarCabecalho(usuario);
  montarRodape();

  $('#botao-atualizar').addEventListener('click', carregarPainel);

  await carregarPainel();
});
