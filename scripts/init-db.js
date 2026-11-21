/**
 * Cria o banco (se necessário) e aplica schema.sql e seed.sql.
 *
 * Por que um script em Node e não um comando psql no README?
 * Porque ele lê a mesma DATABASE_URL do .env que o servidor usa. Assim não
 * existe a chance de aplicar o esquema em um banco diferente do que a
 * aplicação vai acessar.
 *
 * Uso: npm run db:init
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const { Client } = require('pg');

require('../src/config/ambiente'); // carrega o .env

const url = new URL(process.env.DATABASE_URL);
const nomeBanco = url.pathname.replace('/', '');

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

async function principal() {
  console.log('Inicializando o banco do EmprestaLab...');
  await garantirBanco();

  const cliente = new Client({ connectionString: url.toString() });
  await cliente.connect();
  try {
    await aplicar('schema.sql', cliente);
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
