/* ==========================================================================
   EmprestaLab — inicialização da administração
   ========================================================================== */

'use strict';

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
