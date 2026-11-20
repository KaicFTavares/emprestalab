const repositorio = require('../repositories/categorias.repositorio');
const { ErroHttp } = require('../utils/erros');

/**
 * Normaliza e valida o nome da categoria.
 * A validação duplicada (aqui e no UNIQUE do banco) é intencional: aqui a
 * mensagem é clara para o usuário; no banco é a garantia final.
 */
function validarNome(nome) {
  const limpo = String(nome ?? '').trim();
  if (limpo.length < 2) {
    throw new ErroHttp(400, 'O nome da categoria deve ter pelo menos 2 caracteres.', {
      campos: ['nome'],
    });
  }
  if (limpo.length > 80) {
    throw new ErroHttp(400, 'O nome da categoria deve ter no máximo 80 caracteres.', {
      campos: ['nome'],
    });
  }
  return limpo;
}

function descricaoLimpa(descricao) {
  const limpa = String(descricao ?? '').trim();
  return limpa === '' ? null : limpa;
}

async function listar() {
  return repositorio.listar();
}

async function criar({ nome, descricao }) {
  return repositorio.criar({ nome: validarNome(nome), descricao: descricaoLimpa(descricao) });
}

async function atualizar(id, { nome, descricao }) {
  const existencia = await repositorio.buscarPorId(id);
  if (!existencia) throw new ErroHttp(404, 'Categoria não encontrada. Atualize a lista.');

  return repositorio.atualizar(id, {
    nome: validarNome(nome),
    descricao: descricaoLimpa(descricao),
  });
}

/**
 * Remove uma categoria vazia. Se houver itens vinculados, a remoção é
 * bloqueada com explicação — apagar a categoria deixaria itens órfãos e
 * quebraria o histórico de empréstimos.
 */
async function remover(id) {
  const existencia = await repositorio.buscarPorId(id);
  if (!existencia) throw new ErroHttp(404, 'Categoria não encontrada. Atualize a lista.');

  const totalItens = await repositorio.contarItens(id);
  if (totalItens > 0) {
    throw new ErroHttp(
      409,
      `Esta categoria possui ${totalItens} item(ns) vinculado(s). Mova ou desative esses itens antes de excluir a categoria.`,
      { itens_vinculados: totalItens }
    );
  }

  await repositorio.remover(id);
}

module.exports = { listar, criar, atualizar, remover };
