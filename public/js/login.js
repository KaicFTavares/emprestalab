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

/** Aplica a máscara ___.___.___-__ enquanto a pessoa digita. */
function mascararCampoCpf(entrada) {
  entrada.addEventListener('input', () => {
    const digitos = entrada.value.replace(/\D/g, '').slice(0, 11);
    let formatado = digitos;
    if (digitos.length > 9) {
      formatado = `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
    } else if (digitos.length > 6) {
      formatado = `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
    } else if (digitos.length > 3) {
      formatado = `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
    }
    entrada.value = formatado;
  });
}

/** Validação simples no cliente: o servidor sempre valida de novo. */
function validarLogin() {
  let valido = true;
  const cpf = $('#login-cpf');
  const senha = $('#login-senha');

  if (!validarCpf(cpf.value)) {
    marcarErro(cpf, 'Informe um CPF válido.');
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
  const cpf = $('#cad-cpf');
  const senha = $('#cad-senha');

  if (nome.value.trim().length < 3) {
    marcarErro(nome, 'Informe seu nome completo.');
    valido = false;
  }
  if (!validarCpf(cpf.value)) {
    marcarErro(cpf, 'Confira o CPF: o dígito verificador não confere.');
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
  mascararCampoCpf($('#login-cpf'));
  mascararCampoCpf($('#cad-cpf'));

  $('#form-login').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparErros($('#form-login'));
    if (!validarLogin()) return;

    const botao = $('#botao-login');
    botao.disabled = true;
    botao.textContent = 'Entrando…';

    try {
      await api.criar('/auth/login', {
        cpf: $('#login-cpf').value,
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
        cpf: $('#cad-cpf').value,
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
