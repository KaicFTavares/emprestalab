/* ==========================================================================
   Detalhe do item — item.html
   Mostra os dados do item, a linha do tempo de disponibilidade e o
   formulário de solicitação (que consulta a disponibilidade antes de
   enviar).
   ========================================================================== */

'use strict';

let itemAtual = null;

/** Data de hoje no formato AAAA-MM-DD, no fuso do navegador. */
function hojeNoNavegador() {
  const agora = new Date();
  const deslocamento = agora.getTimezoneOffset() * 60_000;
  return new Date(agora.getTime() - deslocamento).toISOString().slice(0, 10);
}

/** Soma dias a uma data ISO. */
function somarDias(dataISO, dias) {
  const data = new Date(`${dataISO}T00:00:00`);
  data.setDate(data.getDate() + dias);
  return data.toISOString().slice(0, 10);
}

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
      class: 'linha-tempo__m',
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

/**
 * Consulta a disponibilidade do período escolhido e escreve o resultado
 * abaixo do campo de data. É a mesma informação que o servidor usa para
 * decidir — a interface só mostra antes de enviar.
 */
async function consultarDisponibilidade() {
  const inicio = $('#data-retirada').value;
  const ajuda = $('#ajuda-disponibilidade');

  if (!inicio) {
    ajuda.textContent = 'Escolha a data para ver a disponibilidade do período.';
    return;
  }

  const fim = somarDias(inicio, 7);
  ajuda.textContent = 'Consultando disponibilidade…';

  try {
    const dados = await api.obter(
      `/itens/${itemAtual.id}/disponibilidade?inicio=${inicio}&fim=${fim}`
    );
    const resultado = dados.dados;

    if (resultado.disponiveis > 0) {
      ajuda.textContent = `${resultado.disponiveis} unidade(s) disponível(is) de ${formatarData(
        inicio
      )} até ${formatarData(fim)}.`;
      ajuda.style.color = 'var(--ufam-verde-escuro)';
    } else {
      const proxima = resultado.proxima_data_livre
        ? ` A próxima data livre é ${formatarData(resultado.proxima_data_livre)}.`
        : '';
      ajuda.textContent = `Sem unidades livres nesse período.${proxima}`;
      ajuda.style.color = 'var(--ufam-vermelho-escuro)';
    }
  } catch (erro) {
    ajuda.textContent = erro.message;
  }
}

async function carregarItem() {
  const parametros = new URLSearchParams(window.location.search);
  const id = parametros.get('id');

  if (!id) {
    window.location.href = 'catalogo.html';
    return;
  }

  try {
    const dados = await api.obter(`/itens/${id}`);
    itemAtual = dados.dados;

    desenharDetalhe(itemAtual);
    desenharLinhaTempo(itemAtual);
    aplicarBloqueio(itemAtual);

    const hoje = hojeNoNavegador();
    const campoData = $('#data-retirada');
    campoData.min = hoje;
    campoData.value = somarDias(hoje, 1);

    campoData.addEventListener('change', consultarDisponibilidade);
    await consultarDisponibilidade();
  } catch (erro) {
    $('#detalhe').innerHTML = '';
    $('#detalhe').append(
      criarElemento('div', { class: 'aviso aviso--erro', texto: erro.message })
    );
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await exigirLogin('catalogo.html');
  if (!usuario) return;

  montarCabecalho(usuario);
  montarRodape();

  await carregarItem();

  // A etiqueta com QR code é uma ferramenta de uso interno do laboratório.
  if (usuario.perfil === 'ADMIN' && itemAtual) {
    $('#area-qr').removeAttribute('hidden');
    $('#imagem-qr').src = `/api/itens/${itemAtual.id}/qrcode`;
  }

  $('#form-solicitacao').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const botao = $('#botao-solicitar');
    const areaErro = $('#area-erro-solicitacao');
    areaErro.innerHTML = '';

    botao.disabled = true;
    botao.textContent = 'Enviando…';

    try {
      const resposta = await api.criar('/emprestimos', {
        item_id: itemAtual.id,
        data_inicio_prevista: $('#data-retirada').value,
      });

      mostrarToast('Solicitação enviada! O administrador vai responder em breve.');
      window.location.href = 'meus-emprestimos.html';
    } catch (erro) {
      areaErro.append(
        criarElemento('div', { class: 'aviso aviso--erro', texto: erro.message })
      );
      botao.disabled = false;
      botao.textContent = 'Enviar solicitação';
    }
  });
});
