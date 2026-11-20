const { ErroHttp } = require('../utils/erros');

/**
 * Barra a requisição quando não há usuário na sessão.
 * A sessão guarda apenas id, nome, e-mail e perfil — nunca a senha.
 */
function exigirLogin(req, res, proximo) {
  if (!req.session?.usuario) {
    return proximo(
      new ErroHttp(401, 'Sua sessão expirou. Entre novamente para continuar.')
    );
  }
  return proximo();
}

module.exports = { exigirLogin };
