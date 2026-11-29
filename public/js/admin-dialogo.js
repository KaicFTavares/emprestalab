/* ==========================================================================
   EmprestaLab — diálogo reutilizável da administração
   ========================================================================== */

'use strict';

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
