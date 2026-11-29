/**
 * Cria o banco (se necessário) e aplica schema.sql e seed.sql.
 *
 * Por que um script em Node e não um comando psql no README?
 * Porque ele lê a mesma DATABASE_URL do .env que o servidor usa. Assim não
 * existe a chance de aplicar o esquema em um banco diferente do que a
 * aplicação vai acessar.
 *
 * Uso:
 *   npm run db:init      cria o banco e completa o seed sem apagar dados
 *   npm run db:reset     recria o baseline de demonstração (uso local)
 *   npm run db:recriar   apaga as tabelas e recria tudo do zero
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const { Client } = require('pg');

require('../src/config/ambiente'); // carrega o .env

const url = new URL(process.env.DATABASE_URL);
const nomeBanco = url.pathname.replace('/', '');
const RESETAR_DADOS = process.argv.includes('--reset');
const RECRIAR_ESTRUTURA = process.argv.includes('--recriar');

// Bancos onde é aceitável apagar tabelas. Qualquer outro nome é recusado,
// para um comando de preparação de apresentação nunca destruir dados reais.
const BANCOS_RECRIAVEIS = new Set(['emprestalab', 'neondb']);

function bancoPodeSerRecriado() {
  return BANCOS_RECRIAVEIS.has(nomeBanco) || nomeBanco.endsWith('_demo');
}

// Conexão inicial no banco padrão "postgres", só para criar o banco.
function clienteDeManutencao() {
  const urlManutencao = new URL(url.toString());
  urlManutencao.pathname = '/postgres';
  return new Client({ connectionString: urlManutencao.toString() });
}

async function garantirBanco() {
  const cliente = clienteDeManutencao();
  await cliente.connect();
  try {
    const { rowCount } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      nomeBanco,
    ]);
    if (rowCount === 0) {
      // Nome de banco não pode ser parametrizado; é validado aqui antes.
      if (!/^[a-z_][a-z0-9_]*$/.test(nomeBanco)) {
        throw new Error(`Nome de banco inválido: ${nomeBanco}`);
      }
      await cliente.query(`CREATE DATABASE ${nomeBanco}`);
      console.log(`Banco "${nomeBanco}" criado.`);
    } else {
      console.log(`Banco "${nomeBanco}" já existe.`);
    }
  } finally {
    await cliente.end();
  }
}

async function aplicar(arquivo, cliente) {
  const caminho = path.join(__dirname, '..', 'db', arquivo);
  const sql = await fs.readFile(caminho, 'utf8');
  await cliente.query(sql);
  console.log(`  ${arquivo} aplicado.`);
}

/**
 * Recria o baseline de demonstração.
 *
 * A operação é destrutiva e fica restrita ao banco local de demonstração.
 * Bancos de teste, produção ou nomes desconhecidos são recusados para evitar
 * que um comando de preparação da apresentação apague dados inesperados.
 */
async function resetarDados(cliente) {
  const nomeSeguro = nomeBanco === 'emprestalab' || nomeBanco.endsWith('_demo');
  if (process.env.NODE_ENV === 'production' || !nomeSeguro) {
    throw new Error(
      `Reset recusado para o banco "${nomeBanco}". Use apenas "emprestalab" ou um nome terminado em "_demo".`
    );
  }

  // O schema.sql já garantiu que todas as tabelas existem. TRUNCATE não
  // aceita "IF EXISTS"; listar as tabelas na ordem das dependências e usar
  // CASCADE é o suficiente.
  await cliente.query(
    `TRUNCATE TABLE
       sessoes, notificacoes, emprestimos, itens, categorias, usuarios
     RESTART IDENTITY CASCADE`
  );
  console.log('  baseline de demonstração removido.');
}

async function principal() {
  console.log('Inicializando o banco do EmprestaLab...');
  await garantirBanco();

  const cliente = new Client({ connectionString: url.toString() });
  await cliente.connect();
  try {
    if (RECRIAR_ESTRUTURA) {
      if (!bancoPodeSerRecriado()) {
        throw new Error(
          `Recriação recusada para o banco "${nomeBanco}". Use apenas "emprestalab", "neondb" ou um nome terminado em "_demo".`
        );
      }
      // DROP em vez de TRUNCATE: serve quando o schema.sql mudou e as tabelas
      // antigas (por exemplo, com a coluna email) ainda existem.
      await cliente.query(
        `DROP TABLE IF EXISTS
           sessoes, notificacoes, emprestimos, itens, categorias, usuarios
         CASCADE`
      );
      console.log('  tabelas antigas removidas.');
    }

    await aplicar('schema.sql', cliente);
    if (RESETAR_DADOS) await resetarDados(cliente);
    await aplicar('seed.sql', cliente);

    // Fuso fixo no próprio banco: o CURRENT_DATE usado nas regras de negócio
    // passa a devolver o dia do ICET, independentemente da máquina que hospeda
    // o PostgreSQL. Vale para as próximas conexões, inclusive as da aplicação.
    await cliente.query(`ALTER DATABASE "${nomeBanco}" SET timezone TO 'America/Manaus'`);
    console.log('  fuso horário do banco definido como America/Manaus.');
  } finally {
    await cliente.end();
  }

  console.log('Pronto. Rode "npm start" e acesse http://localhost:3000');
}

principal().catch((erro) => {
  console.error('Falha ao inicializar o banco:', erro.message);
  process.exit(1);
});
