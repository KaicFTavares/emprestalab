/* ==========================================================================
   EmprestaLab — detalhe e linha do tempo do item
   ========================================================================== */

'use strict';

/** Desenha o cabeçalho do item com os principais dados. */
function desenharDetalhe(item) {
  const destino = $('#detalhe');
  destino.innerHTML = '';

  destino.append(
    criarElemento('span', { class: 'item-cartao__meta', texto: item.categoria })
  );

  const titulo = criarElemento('h1', { style: 'font-size: var(--tamanho-xl)' });
  titulo.append(criarElemento('span', { html: escaparHtml(item.nome) }));
  destino.append(titulo);

  destino.append(
    criarElemento('p', { class: 'texto-suave', texto: item.descricao || 'Sem descrição.' })
  );

  const grade = criarElemento('div', { class: 'grade', style: 'margin-top: var(--e-3)' });

  const fatos = [
    ['Localização', item.localizacao],
    ['Unidades cadastradas', String(item.quantidade_total)],
    ['Disponíveis agora', String(item.disponiveis_agora)],
    ['Estado de conservação', item.estado],
  ];

  for (const [rotulo, valor] of fatos) {
    grade.append(
      criarElemento('div', { class: 'cartao cartao--compacto' }, [
        criarElemento('span', { class: 'item-cartao__meta', texto: rotulo }),
        criarElemento('strong', { texto: valor, style: 'font-size: var(--tamanho-md)' }),
      ])
    );
  }

  destino.append(grade);
}

/**
 * Desenha a linha do tempo: os períodos ocupados e, em contraste, o que
 * está livre. É a forma visual da RN04 — o aluno enxerga por que um item
 * aparece como indisponível em determinada data.
 */
function desenharLinhaTempo(item) {
  const destino = $('#linha-tempo');
  destino.innerHTML = '';

  const periodos = item.periodos_ocupados || [];

  if (periodos.length === 0) {
    destino.append(
      criarElemento('div', { class: 'aviso aviso--sucesso' }, [
        criarElemento('span', {
          texto: 'Nenhum período reservado até agora. O item está livre para solicitação.',
        }),
      ])
    );
    return;
  }

  const lista = criarElemento('div', { class: 'linha-tempo' });

  for (const periodo of periodos) {
    const momento = criarElemento('div', {
      class: 'linha-tempo__momento',
      'data-status': 'APROVADO',
    });

    momento.append(
      criarElemento('div', {
        class: 'linha-tempo__titulo',
        texto: `${formatarData(periodo.inicio)} até ${formatarData(periodo.fim)}`,
      })
    );

    momento.append(
      criarElemento('div', {
        class: 'linha-tempo__periodo',
        texto: `${periodo.unidades} unidade(s) reservada(s) neste período`,
      })
    );

    lista.append(momento);
  }

  destino.append(lista);

  destino.append(
    criarElemento('p', {
      class: 'texto-pequeno texto-suave',
      texto:
        'Fora dos períodos acima, as unidades estão livres. Na dúvida, use o formulário ao lado: ele consulta a disponibilidade real do período.',
    })
  );
}

/** Mostra (ou esconde) o motivo que impede a solicitação. */
function aplicarBloqueio(item) {
  const area = $('#area-solicitacao');
  const areaErro = $('#area-erro-solicitacao');
  const botao = $('#botao-solicitar');

  areaErro.innerHTML = '';

  if (item.permitir_solicitacao) {
    botao.disabled = false;
    return;
  }

  areaErro.append(
    criarElemento('div', { class: 'aviso aviso--atencao' }, [
      criarElemento('span', { texto: item.motivo_bloqueio || 'Este item não pode ser solicitado agora.' }),
    ])
  );
  botao.disabled = true;
}
