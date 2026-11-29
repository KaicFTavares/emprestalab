const { ErroHttp } = require('../utils/erros');

/** Rota de API inexistente: responde 404 em JSON em vez de HTML. */
function rotaNaoEncontrada(req, res) {
  res.status(404).json({
    erro: `A rota ${req.method} ${req.originalUrl} não existe. Confira o endereço ou consulte docs/03-api.md.`,
  });
}

/**
 * Middleware final de erros (precisa dos 4 parâmetros para o Express
 * reconhecê-lo como tratador de erros).
 *
 * A ordem das verificações importa: erros previstos (ErroHttp) viram a
 * resposta que o serviço escolheu; erros de infraestrutura viram 500 com
 * mensagem genérica, sem expor detalhes internos ao cliente.
 */
function tratadorDeErros(erro, req, res, proximo) {
  if (erro instanceof ErroHttp) {
    return res.status(erro.status).json({
      erro: erro.message,
      ...(erro.detalhe ? { detalhe: erro.detalhe } : {}),
    });
  }

  // JSON malformado enviado pelo cliente.
  if (erro.type === 'entity.parse.failed') {
    return res.status(400).json({
      erro: 'O corpo da requisição não é um JSON válido. Verifique a sintaxe enviada.',
    });
  }

  // Códigos do PostgreSQL: 23505 = UNIQUE, 23503 = FK, 23514 = CHECK.
  if (erro.code === '23505') {
    return res.status(409).json({
      erro: 'Já existe um registro com este valor. Confira o CPF ou o nome informado.',
    });
  }
  if (erro.code === '23503') {
    return res.status(409).json({
      erro: 'Este registro está vinculado a outros dados e não pode ser removido.',
    });
  }
  if (erro.code === '23514') {
    return res.status(400).json({
      erro: 'Um dos valores enviados não atende às regras do banco de dados.',
    });
  }

  console.error('[erro]', erro);
  return res.status(500).json({
    erro: 'Erro inesperado no servidor. Tente novamente; se persistir, avise o responsável.',
  });
}

module.exports = { rotaNaoEncontrada, tratadorDeErros };
