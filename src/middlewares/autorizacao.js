const { ErroHttp } = require('../utils/erros');

/**
 * Controle de acesso por perfil (RN03).
 * Sempre usado depois de exigirLogin na cadeia de middlewares da rota.
 */
function exigirPerfil(perfil) {
  return (req, res, proximo) => {
    if (!req.session?.usuario) {
      return proximo(new ErroHttp(401, 'Sua sessão expirou. Entre novamente para continuar.'));
    }
    if (req.session.usuario.perfil !== perfil) {
      return proximo(
        new ErroHttp(403, `Esta ação exige o perfil ${perfil}. Entre com uma conta autorizada.`)
      );
    }
    return proximo();
  };
}

const exigirAdmin = exigirPerfil('ADMIN');

module.exports = { exigirPerfil, exigirAdmin };
