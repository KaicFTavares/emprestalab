const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { exigirLogin } = require('../middlewares/autenticacao');
const { exigirAdmin } = require('../middlewares/autorizacao');
const controlador = require('../controllers/categorias.controlador');

const rotas = Router();

rotas.use(exigirLogin);

rotas.get('/', asyncHandler(controlador.listar));
rotas.post('/', exigirAdmin, asyncHandler(controlador.criar));
rotas.put('/:id', exigirAdmin, asyncHandler(controlador.atualizar));
rotas.delete('/:id', exigirAdmin, asyncHandler(controlador.remover));

module.exports = rotas;
