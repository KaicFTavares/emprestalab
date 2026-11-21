const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { exigirLogin } = require('../middlewares/autenticacao');
const { exigirAdmin } = require('../middlewares/autorizacao');
const controlador = require('../controllers/emprestimos.controlador');

const rotas = Router();

rotas.use(exigirLogin);

// "meus" antes das rotas com :id para não ser interpretado como identificador.
rotas.get('/meus', asyncHandler(controlador.meus));
rotas.get('/', exigirAdmin, asyncHandler(controlador.listar));

rotas.post('/', asyncHandler(controlador.solicitar));

// Transições de estado. Todas exigem o perfil de administrador (RN03),
// exceto o cancelamento, que é do próprio aluno.
rotas.patch('/:id/aprovar', exigirAdmin, asyncHandler(controlador.aprovar));
rotas.patch('/:id/recusar', exigirAdmin, asyncHandler(controlador.recusar));
rotas.patch('/:id/retirar', exigirAdmin, asyncHandler(controlador.retirar));
rotas.patch('/:id/devolver', exigirAdmin, asyncHandler(controlador.devolver));
rotas.patch('/:id/cancelar', asyncHandler(controlador.cancelar));

module.exports = rotas;
