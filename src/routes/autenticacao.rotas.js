const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { exigirLogin } = require('../middlewares/autenticacao');
const controlador = require('../controllers/autenticacao.controlador');

const rotas = Router();

rotas.post('/cadastro', asyncHandler(controlador.cadastrar));
rotas.post('/login', asyncHandler(controlador.entrar));
rotas.post('/logout', exigirLogin, asyncHandler(controlador.sair));
rotas.get('/eu', exigirLogin, controlador.eu);

module.exports = rotas;
