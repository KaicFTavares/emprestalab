/* ==========================================================================
   Login — login.html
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

/** Formata um CPF parcial sem exigir os 11 dígitos. */
function formatarCpfParcial(digitos) {
  if (digitos.length > 9) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
  }
  if (digitos.length > 6) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
  }
  if (digitos.length > 3) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
  }
  return digitos;
}

/**
 * Aplica a máscara ___.___.___-__ enquanto a pessoa digita ou cola.
 *
 * O campo não usa o atributo maxlength: o navegador truncaria o texto colado
 * antes de esta função remover espaços e pontuação. Era isso que fazia um CPF
 * copiado com um espaço no começo perder o último dígito.
 */
function mascararCampoCpf(entrada) {
  entrada.addEventListener('input', () => {
    const digitos = entrada.value.replace(/\D/g, '').slice(0, 11);
    const formatado = formatarCpfParcial(digitos);
    if (entrada.value !== formatado) entrada.value = formatado;
  });
}

/** Validação simples no cliente: o servidor sempre valida de novo. */
function validarLogin() {
  let valido = true;
  const cpf = $('#login-cpf');
  const senha = $('#login-senha');
  const digitosCpf = cpf.value.replace(/\D/g, '');

  if (digitosCpf.length !== 11) {
    marcarErro(cpf, 'Informe os 11 dígitos do CPF.');
    valido = false;
  } else if (!validarCpf(digitosCpf)) {
    marcarErro(cpf, 'CPF inválido: confira os números digitados.');
    valido = false;
  }
  if (senha.value.length < 8) {
    marcarErro(senha, 'A senha precisa ter pelo menos 8 caracteres.');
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

  mascararCampoCpf($('#login-cpf'));

  $('#form-login').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparErros($('#form-login'));
    if (!validarLogin()) return;

    const botao = $('#botao-login');
    botao.disabled = true;
    botao.textContent = 'Entrando…';

    try {
      await api.criar('/auth/login', {
        cpf: $('#login-cpf').value.replace(/\D/g, ''),
        senha: $('#login-senha').value,
      });
      window.location.href = destinoAposLogin();
    } catch (erro) {
      mostrarErroGeral(erro.message);
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  });
});
