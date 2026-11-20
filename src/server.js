const app = require('./app');
const { porta } = require('./config/ambiente');
const { testarConexao, fecharPool } = require('./config/db');

/**
 * Ponto de entrada: testa o banco antes de abrir a porta. Se a conexão
 * falhar, o erro aparece no terminal de forma explícita em vez de estourar
 * na primeira requisição do usuário.
 */
async function iniciar() {
  const { banco, versao } = await testarConexao();
  const versaoCurta = versao.split(' ').slice(0, 2).join(' ');

  const servidor = app.listen(porta, () => {
    console.log(`EmprestaLab rodando em http://localhost:${porta}`);
    console.log(`Banco: ${banco} (${versaoCurta})`);
  });

  // Encerramento ordenado: para de aceitar conexões e fecha o pool.
  async function encerrar(sinal) {
    console.log(`\n${sinal} recebido. Encerrando o servidor...`);
    servidor.close(async () => {
      await fecharPool();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => encerrar('SIGINT'));
  process.on('SIGTERM', () => encerrar('SIGTERM'));
}

iniciar().catch((erro) => {
  console.error('Não foi possível iniciar o servidor:', erro.message);
  console.error('Verifique se o PostgreSQL está ativo e se DATABASE_URL está correta no .env.');
  process.exit(1);
});
