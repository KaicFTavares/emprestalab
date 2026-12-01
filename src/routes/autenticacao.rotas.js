const { Router } = require('express');
const { asyncHandler } = require('../utils/erros');
const { exigirLogin } = require('../middlewares/autenticacao');
const controlador = require('../controllers/autenticacao.controlador');

const rotas = Router();

// A interface pública oferece apenas login. Esta rota permanece para
// provisionamento controlado (seed/importação) e para os testes de integração;
// o aluno não cria a própria conta pela tela.
rotas.post('/cadastro', asyncHandler(controlador.cadastrar));
rotas.post('/login', asyncHandler(controlador.entrar));
rotas.post('/logout', exigirLogin, asyncHandler(controlador.sair));
rotas.get('/eu', exigirLogin, controlador.eu);

module.exports = rotas;
