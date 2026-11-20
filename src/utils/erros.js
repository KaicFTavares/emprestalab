/**
 * Erro com código HTTP embutido.
 * Os serviços (regras de negócio) lançam ErroHttp; o middleware de erros
 * traduz isso em uma resposta JSON. Assim a regra de negócio não precisa
 * conhecer `res` nem `status`.
 */
class ErroHttp extends Error {
  constructor(status, mensagem, detalhe = null) {
    super(mensagem);
    this.name = 'ErroHttp';
    this.status = status;
    this.detalhe = detalhe;
  }
}

/**
 * Envolve um manipulador assíncrono para que qualquer erro (inclusive de
 * `await` rejeitado) chegue ao middleware de erros. Sem isso, um erro em
 * função async derrubaria a requisição com "unhandled promise rejection".
 */
function asyncHandler(manipulador) {
  return (req, res, proximo) => {
    Promise.resolve(manipulador(req, res, proximo)).catch(proximo);
  };
}

module.exports = { ErroHttp, asyncHandler };
