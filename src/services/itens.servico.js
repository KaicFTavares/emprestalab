const itens = require('../repositories/itens.repositorio');
const categorias = require('./categorias.servico');
const { ErroHttp } = require('../utils/erros');
const { ehDataISO } = require('../utils/validacao');

const ESTADOS_VALIDOS = ['NOVO', 'BOM', 'REGULAR', 'RUIM'];
const PRAZO_PADRAO_DIAS = 7;

function validarNome(nome) {
  const limpo = String(nome ?? '').trim();
  if (limpo.length < 2) {
    throw new ErroHttp(400, 'O nome do item deve ter pelo menos 2 caracteres.', {
      campos: ['nome'],
    });
  }
  return limpo;
}

function validarLocalizacao(localizacao) {
  const limpo = String(localizacao ?? '').trim();
  if (limpo.length < 2) {
    throw new ErroHttp(400, 'Informe a localização do item (laboratório, sala ou responsável).', {
      campos: ['localizacao'],
    });
  }
  return limpo;
}

function validarQuantidade(quantidade) {
  const numero = Number(quantidade);
  if (!Number.isInteger(numero) || numero < 0) {
    throw new ErroHttp(400, 'A quantidade deve ser um número inteiro maior ou igual a zero.', {
      campos: ['quantidade_total'],
    });
  }
  return numero;
}

function validarEstado(estado) {
  const limpo = String(estado ?? 'BOM').trim().toUpperCase();
  if (!ESTADOS_VALIDOS.includes(limpo)) {
    throw new ErroHttp(
      400,
      `Estado inválido. Use um destes valores: ${ESTADOS_VALIDOS.join(', ')}.`,
      { campos: ['estado'] }
    );
  }
  return limpo;
}

async function montarDados(corpo) {
  // Reaproveita a validação de categorias: se o id não existe, ela responde 404.
  const categoriaId = Number(corpo.categoria_id);
  if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
    throw new ErroHttp(400, 'Selecione uma categoria válida.', { campos: ['categoria_id'] });
  }
  const lista = await categorias.listar();
  if (!lista.some((categoria) => categoria.id === categoriaId)) {
    throw new ErroHttp(404, 'Categoria não encontrada. Selecione uma categoria existente.', {
      campos: ['categoria_id'],
    });
  }

  return {
    nome: validarNome(corpo.nome),
    descricao: String(corpo.descricao ?? '').trim() || null,
    categoriaId,
    localizacao: validarLocalizacao(corpo.localizacao),
    quantidadeTotal: validarQuantidade(corpo.quantidade_total),
    estado: validarEstado(corpo.estado),
  };
}

/**
 * Lista o catálogo. Filtros vazios viram null para que a consulta SQL ignore
 * a condição correspondente.
 */
async function listar(filtros, paginacao) {
  const busca = String(filtros.busca ?? '').trim();
  const localizacao = String(filtros.localizacao ?? '').trim();

  let somenteDisponiveis = null;
  if (filtros.disponivel === 'true') somenteDisponiveis = true;
  if (filtros.disponivel === 'false') somenteDisponiveis = false;

  const { itens: lista, total } = await itens.listar({
    busca: busca || null,
    categoriaId: Number(filtros.categoria_id) || null,
    localizacao: localizacao || null,
    somenteDisponiveis,
    porPagina: paginacao.porPagina,
    deslocamento: paginacao.deslocamento,
  });

  return { itens: lista, total };
}

/**
 * Detalhe do item com tudo o que a página precisa para decidir e desenhar a
 * linha do tempo: disponibilidade atual, períodos ocupados e, se houver
 * bloqueio, o motivo em linguagem natural.
 */
async function detalhar(id) {
  const item = await itens.buscarPorId(id);
  if (!item) throw new ErroHttp(404, 'Item não encontrado. Volte ao catálogo.');

  const periodos = await itens.listarPeriodosOcupados(id);

  const resultado = {
    ...item,
    periodos_ocupados: periodos,
    permitir_solicitacao: false,
    motivo_bloqueio: null,
  };

  if (!item.ativo) {
    resultado.motivo_bloqueio = 'Este item foi desativado e não pode ser emprestado.';
    return resultado;
  }

  if (item.quantidade_total === 0) {
    resultado.motivo_bloqueio = 'Este item está sem unidades em condições de uso.';
    return resultado;
  }

  if (item.disponiveis_agora === 0) {
    resultado.motivo_bloqueio = 'Todas as unidades estão emprestadas neste momento.';
    return resultado;
  }

  resultado.permitir_solicitacao = true;
  return resultado;
}

/**
 * Disponibilidade de um item em um período informado.
 * Retorna também a próxima data livre, para a interface sugerir uma data em
 * vez de só recusar.
 */
async function consultarDisponibilidade(id, inicio, fim) {
  if (!ehDataISO(inicio) || !ehDataISO(fim)) {
    throw new ErroHttp(422, 'Informe as datas no formato AAAA-MM-DD, por exemplo 2026-12-01.', {
      campos: ['inicio', 'fim'],
    });
  }
  if (fim <= inicio) {
    throw new ErroHttp(422, 'A data final deve ser posterior à data inicial.', { campos: ['fim'] });
  }

  const item = await itens.buscarPorId(id);
  if (!item) throw new ErroHttp(404, 'Item não encontrado. Volte ao catálogo.');

  const comprometidas = await itens.contarComprometidasNoPeriodo(id, inicio, fim);
  const disponiveis = Math.max(0, item.quantidade_total - comprometidas);

  return {
    item_id: item.id,
    item: item.nome,
    inicio,
    fim,
    quantidade_total: item.quantidade_total,
    comprometidas,
    disponiveis,
    proxima_data_livre:
      disponiveis > 0
        ? inicio
        : await itens.buscarProximaDataLivre(id, inicio, item.quantidade_total, PRAZO_PADRAO_DIAS),
  };
}

async function listarLocalizacoes() {
  return itens.listarLocalizacoes();
}

async function criar(corpo) {
  return itens.criar(await montarDados(corpo));
}

async function atualizar(id, corpo) {
  const item = await itens.buscarPorId(id);
  if (!item) throw new ErroHttp(404, 'Item não encontrado. Atualize a lista.');

  return itens.atualizar(id, await montarDados(corpo));
}

/**
 * Desativa o item (RN08). A quantidade não é zerada: o histórico continua
 * coerente e o item pode ser reativado no futuro.
 */
async function desativar(id) {
  const item = await itens.buscarPorId(id);
  if (!item) throw new ErroHttp(404, 'Item não encontrado. Atualize a lista.');
  if (!item.ativo) throw new ErroHttp(409, 'Este item já está desativado.');

  await itens.desativar(id);
}

module.exports = {
  listar,
  detalhar,
  consultarDisponibilidade,
  listarLocalizacoes,
  criar,
  atualizar,
  desativar,
  PRAZO_PADRAO_DIAS,
};
