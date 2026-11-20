const path = require('node:path');

// Carrega o .env da raiz do projeto, independente do diretório de execução.
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const obrigatorias = ['DATABASE_URL', 'SEGREDO_SESSAO'];
const ausentes = obrigatorias.filter((nome) => !process.env[nome]);

if (ausentes.length > 0) {
  console.error(
    `[config] Variáveis de ambiente ausentes: ${ausentes.join(', ')}.\n` +
      '[config] Copie .env.example para .env e preencha os valores.'
  );
  process.exit(1);
}

module.exports = {
  porta: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL,
  segredoSessao: process.env.SEGREDO_SESSAO,
  emProducao: process.env.NODE_ENV === 'production',
};
