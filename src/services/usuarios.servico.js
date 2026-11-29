const bcrypt = require('bcryptjs');
const usuarios = require('../repositories/usuarios.repositorio');
const { ErroHttp } = require('../utils/erros');
const { normalizarEmail, validarEmail, validarSenha } = require('../utils/validacao');

// Custo do bcrypt: cada incremento dobra o tempo de cálculo do hash.
// 10 é o valor recomendado para aplicações web em 2024+ (OWASP).
const CUSTO_BCRYPT = 10;

/**
 * Cadastra um usuário novo.
 * Toda validação fica aqui, no servidor, e não apenas no JavaScript da
 * página: validação no cliente é conveniência, no servidor é regra.
 */
async function cadastrar({ nome, email, senha }) {
  const nomeLimpo = String(nome ?? '').trim();
  const emailLimpo = normalizarEmail(email);

  if (nomeLimpo.length < 3) {
    throw new ErroHttp(400, 'O nome deve ter pelo menos 3 caracteres.', { campos: ['nome'] });
  }

  if (!validarEmail(emailLimpo)) {
    throw new ErroHttp(400, 'Informe um e-mail válido, no formato nome@dominio.com.', {
      campos: ['email'],
    });
  }

  if (!validarSenha(senha)) {
    throw new ErroHttp(
      400,
      'A senha deve ter no mínimo 8 caracteres, com pelo menos uma letra e um número.',
      { campos: ['senha'] }
    );
  }

  // Checagem antecipada para devolver mensagem clara (RN01).
  // A garantia final continua sendo o UNIQUE do banco.
  const existente = await usuarios.buscarPorEmail(emailLimpo);
  if (existente) {
    throw new ErroHttp(
      409,
      'Este e-mail já está cadastrado. Entre com a conta existente ou use outro e-mail.',
      { campos: ['email'] }
    );
  }

  const senhaHash = await bcrypt.hash(senha, CUSTO_BCRYPT);

  return usuarios.criar({
    nome: nomeLimpo,
    email: emailLimpo,
    senhaHash,
    perfil: 'ALUNO', // perfil administrativo só é criado por script/seed
  });
}

/**
 * Confere e-mail e senha.
 * A mensagem de erro é a mesma para e-mail inexistente e senha errada, para
 * não revelar quais e-mails existem no sistema.
 */
async function autenticar({ email, senha }) {
  const emailLimpo = normalizarEmail(email);

  if (!emailLimpo || !senha) {
    throw new ErroHttp(400, 'Informe e-mail e senha para entrar.', {
      campos: ['email', 'senha'],
    });
  }

  const usuario = await usuarios.buscarPorEmail(emailLimpo);
  const credenciaisInvalidas = new ErroHttp(
    401,
    'E-mail ou senha incorretos. Confira os dados e tente novamente.'
  );

  if (!usuario) throw credenciaisInvalidas;

  const senhaConfere = await bcrypt.compare(String(senha), usuario.senha_hash);
  if (!senhaConfere) throw credenciaisInvalidas;

  // Devolve apenas o que a sessão precisa guardar.
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
  };
}

async function perfil(id) {
  const usuario = await usuarios.buscarPorId(id);
  if (!usuario) throw new ErroHttp(404, 'Usuário não encontrado.');
  return usuario;
}

module.exports = { cadastrar, autenticar, perfil };
