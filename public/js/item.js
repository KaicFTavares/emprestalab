/* ==========================================================================
   EmprestaLab — consulta e solicitação do item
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
      await api.criar('/emprestimos', {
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
