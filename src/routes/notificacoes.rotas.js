const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { exigirLogin } = require('../middlewares/autenticacao');
const controlador = require('../controllers/notificacoes.controlador');

const rotas = Router();

rotas.use(exigirLogin);

rotas.get('/', asyncHandler(controlador.listar));
rotas.patch('/lidas', asyncHandler(controlador.marcarTodasLidas));
rotas.patch('/:id/lida', asyncHandler(controlador.marcarLida));

module.exports = rotas;
