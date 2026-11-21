const path = require('node:path');

// Carrega o .env da raiz do projeto, independente do diretório de execução.
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

/**
 * Fuso horário do ICET.
 *
 * A aplicação é usada por pessoas em Itacoatiara e no campus de Manaus, que
 * compartilham o mesmo fuso (UTC-4, sem horário de verão desde 2019). Fixar
 * o fuso aqui garante que "hoje" seja o mesmo dia para o servidor e para o
 * usuário, mesmo que a máquina onde o sistema roda esteja em outro fuso
 * (por exemplo, um servidor na nuvem configurado em UTC).
 *
 * "America/Manaus" é o nome do fuso no banco de dados oficial de fusos
 * horários (IANA): não existe uma entrada por cidade, e sim por região que
 * compartilha as mesmas regras de horário.
 */
process.env.TZ = 'America/Manaus';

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
