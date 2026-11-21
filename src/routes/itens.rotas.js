const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { exigirLogin } = require('../middlewares/autenticacao');
const { exigirAdmin } = require('../middlewares/autorizacao');
const controlador = require('../controllers/itens.controlador');

const rotas = Router();

// Consulta é liberada para qualquer usuário autenticado; escrita é só do
// administrador (RN03).
rotas.use(exigirLogin);

// Rotas literais vêm antes de /:id, senão "localizacoes" seria lido como id.
rotas.get('/localizacoes', asyncHandler(controlador.localizacoes));
rotas.get('/:id/qrcode', exigirAdmin, asyncHandler(controlador.qrcode));
rotas.get('/:id/disponibilidade', asyncHandler(controlador.disponibilidade));
rotas.get('/:id', asyncHandler(controlador.detalhar));
rotas.get('/', asyncHandler(controlador.listar));

rotas.post('/', exigirAdmin, asyncHandler(controlador.criar));
rotas.put('/:id', exigirAdmin, asyncHandler(controlador.atualizar));
rotas.delete('/:id', exigirAdmin, asyncHandler(controlador.desativar));

module.exports = rotas;
