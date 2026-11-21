/* ==========================================================================
   Login e cadastro — login.html
   ========================================================================== */

'use strict';

/** Página para onde o usuário vai depois de entrar (vem na URL). */
function destinoAposLogin() {
  const parametros = new URLSearchParams(window.location.search);
  return parametros.get('destino') || 'catalogo.html';
}

/** Mostra ou esconde a mensagem de erro no topo do formulário. */
function mostrarErroGeral(mensagem) {
  const area = $('#area-erro');
  area.innerHTML = '';
  if (!mensagem) {
    area.setAttribute('hidden', 'hidden');
    return;
  }
  area.removeAttribute('hidden');
  area.append(criarElemento('div', { class: 'aviso aviso--erro', texto: mensagem }));
}

/**
 * Marca o campo como inválido e escreve a mensagem abaixo dele.
 * O servidor também valida: aqui a validação é só para dar retorno rápido.
 */
function marcarErro(campo, mensagem) {
  const entrada = $(`#${campo.id}`);
  const alvo = $(`#erro-${campo.id}`);
  entrada.setAttribute('aria-invalid', 'true');
  alvo.textContent = mensagem;
  alvo.removeAttribute('hidden');
}

function limparErros(formulario) {
  mostrarErroGeral(null);
  $$('.campo__erro', formulario).forEach((erro) => {
    erro.setAttribute('hidden', 'hidden');
    erro.textContent = '';
  });
  $$('input[aria-invalid]', formulario).forEach((entrada) => {
    entrada.removeAttribute('aria-invalid');
  });
}

/** Alterna entre as abas Entrar e Criar conta. */
function trocarAba(aba) {
  const ehLogin = aba === 'entrar';

  $('#form-login').hidden = !ehLogin;
  $('#form-cadastro').hidden = ehLogin;

  const botaoLogin = $('#aba-entrar');
  const botaoCadastro = $('#aba-cadastrar');
  botaoLogin.className = ehLogin ? 'btn btn--primario' : 'btn btn--contorno';
  botaoCadastro.className = ehLogin ? 'btn btn--contorno' : 'btn btn--primario';
  botaoLogin.setAttribute('aria-selected', String(ehLogin));
  botaoCadastro.setAttribute('aria-selected', String(!ehLogin));

  limparErros($('#form-login'));
  limparErros($('#form-cadastro'));
}

/** Validação simples no cliente: o servidor sempre valida de novo. */
function validarLogin() {
  let valido = true;
  const email = $('#login-email');
  const senha = $('#login-senha');

  if (!email.value.trim() || !email.value.includes('@')) {
    marcarErro(email, 'Informe um e-mail válido.');
    valido = false;
  }
  if (senha.value.length < 8) {
    marcarErro(senha, 'A senha precisa ter pelo menos 8 caracteres.');
    valido = false;
  }
  return valido;
}

function validarCadastro() {
  let valido = true;
  const nome = $('#cad-nome');
  const email = $('#cad-email');
  const senha = $('#cad-senha');

  if (nome.value.trim().length < 3) {
    marcarErro(nome, 'Informe seu nome completo.');
    valido = false;
  }
  if (!email.value.trim() || !email.value.includes('@')) {
    marcarErro(email, 'Informe um e-mail válido.');
    valido = false;
  }
  if (senha.value.length < 8 || !/[A-Za-z]/.test(senha.value) || !/\d/.test(senha.value)) {
    marcarErro(senha, 'Use no mínimo 8 caracteres, com uma letra e um número.');
    valido = false;
  }
  return valido;
}

document.addEventListener('DOMContentLoaded', async () => {
  await carregarSessao();
  montarCabecalho(usuarioAtual);
  montarRodape();

  // Quem já está logado não precisa da tela de login.
  if (usuarioAtual) {
    window.location.href = destinoAposLogin();
    return;
  }

  $('#aba-entrar').addEventListener('click', () => trocarAba('entrar'));
  $('#aba-cadastrar').addEventListener('click', () => trocarAba('cadastrar'));

  $('#form-login').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparErros($('#form-login'));
    if (!validarLogin()) return;

    const botao = $('#botao-login');
    botao.disabled = true;
    botao.textContent = 'Entrando…';

    try {
      await api.criar('/auth/login', {
        email: $('#login-email').value.trim(),
        senha: $('#login-senha').value,
      });
      window.location.href = destinoAposLogin();
    } catch (erro) {
      mostrarErroGeral(erro.message);
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  });

  $('#form-cadastro').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparErros($('#form-cadastro'));
    if (!validarCadastro()) return;

    const botao = $('#botao-cadastro');
    botao.disabled = true;
    botao.textContent = 'Criando conta…';

    try {
      await api.criar('/auth/cadastro', {
        nome: $('#cad-nome').value.trim(),
        email: $('#cad-email').value.trim(),
        senha: $('#cad-senha').value,
      });
      window.location.href = destinoAposLogin();
    } catch (erro) {
      mostrarErroGeral(erro.message);
      botao.disabled = false;
      botao.textContent = 'Criar conta';
    }
  });
});
