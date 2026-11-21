const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { exigirLogin } = require('../middlewares/autenticacao');
const { exigirAdmin } = require('../middlewares/autorizacao');
const painel = require('../repositories/painel.repositorio');

/**
 * Painel de indicadores da coordenação (RF14).
 * Exclusivo do perfil ADMIN (RN03).
 */
const rotas = Router();

rotas.use(exigirLogin, exigirAdmin);

rotas.get(
  '/resumo',
  asyncHandler(async (req, res) => {
    const [resumo, maisUsados, porLocalizacao, atrasados] = await Promise.all([
      painel.resumo(),
      painel.maisUsados(),
      painel.porLocalizacao(),
      painel.emprestimosAtrasados(),
    ]);

    res.json({
      dados: {
        resumo,
        mais_usados: maisUsados,
        por_localizacao: porLocalizacao,
        emprestimos_atrasados: atrasados,
      },
    });
  })
);

module.exports = rotas;
