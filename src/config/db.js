const { Pool } = require('pg');
const { databaseUrl, emProducao } = require('./ambiente');

/**
 * Pool de conexões: o Express atende várias requisições ao mesmo tempo e cada
 * uma precisa de uma conexão. O pool reaproveita conexões abertas em vez de
 * abrir uma nova a cada requisição (o que seria lento).
 */
const pool = new Pool({
  connectionString: databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl: emProducao ? { rejectUnauthorized: false } : false,
});

pool.on('error', (erro) => {
  console.error('[db] Erro inesperado em conexão ociosa:', erro.message);
});

/**
 * Executa uma consulta parametrizada.
 * Os valores vão em `parametros` ($1, $2, ...) e nunca são concatenados na
 * string SQL — é isso que impede SQL Injection (RNF02).
 */
function consultar(texto, parametros = []) {
  return pool.query(texto, parametros);
}

/**
 * Executa várias operações na mesma transação: ou tudo é confirmado (COMMIT),
 * ou tudo é desfeito (ROLLBACK). Usado em fluxos que alteram duas tabelas,
 * como aprovar um empréstimo e gravar a notificação do aluno.
 */
async function emTransacao(operacao) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await operacao(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
}

async function testarConexao() {
  const { rows } = await pool.query('SELECT current_database() AS banco, version() AS versao');
  return rows[0];
}

function fecharPool() {
  return pool.end();
}

module.exports = { pool, consultar, emTransacao, testarConexao, fecharPool };
