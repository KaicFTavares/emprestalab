const servico = require('../services/usuarios.servico');

/**
 * Controllers são a camada mais fina: leem a requisição, chamam o serviço e
 * devolvem a resposta. Regra de negócio não mora aqui.
 */

async function cadastrar(req, res) {
  const usuario = await servico.cadastrar(req.body ?? {});

  // Cadastro já autentica: menos atrito para o aluno que chegou na hora da aula.
  req.session.usuario = usuario;

  return res.status(201).json({ dados: { usuario } });
}

async function entrar(req, res) {
  const usuario = await servico.autenticar(req.body ?? {});
  req.session.usuario = usuario;
  return res.json({ dados: { usuario } });
}

function sair(req, res) {
  req.session.destroy((erro) => {
    if (erro) {
      return res.status(500).json({
        erro: 'Não foi possível encerrar a sessão. Tente novamente.',
      });
    }
    res.clearCookie('emprestalab.sid');
    return res.status(204).end();
  });
}

function eu(req, res) {
  return res.json({ dados: { usuario: req.session.usuario } });
}

module.exports = { cadastrar, entrar, sair, eu };
