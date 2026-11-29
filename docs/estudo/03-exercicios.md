# Exercícios — EmprestaLab

> **Como usar:** não leia a resposta antes de tentar. Escreva a sua resposta, em voz alta ou no papel, e só depois compare. O objetivo não é acertar; é descobrir o que você ainda não sabe explicar.
>
> **Cinco blocos, 40 exercícios.** Os primeiros são de reconhecimento; os últimos são de defesa. Se você tem uma semana, faça um bloco por dia e repita o bloco 5 na véspera.

| Bloco | Exercícios | O que treina |
|---|---|---|
| 1 — Reconhecimento | 1–8 | usar o sistema e localizar as coisas |
| 2 — Regras de negócio | 9–18 | prever o comportamento antes de testar |
| 3 — Banco de dados | 19–26 | ler e escrever SQL do projeto |
| 4 — Código e depuração | 27–34 | seguir o fluxo e imaginar mudanças |
| 5 — Defesa | 35–40 | argumentar, comparar e reconhecer limites |

---

# Bloco 1 — Reconhecimento

## Exercício 1 — Os três números da vitrine

Abra `http://localhost:3000` sem estar logado. A vitrine mostra três números. **De onde vem cada um?** Cite o arquivo e a consulta.

> **Resposta.** Os três vêm de `GET /api/publico/itens` e `GET /api/publico/categorias`, consumidos por `public/js/vitrine.js`.
>
> - **Itens cadastrados:** `paginacao.total` da listagem pública, que conta apenas `itens.ativo = TRUE`.
> - **Categorias:** `dados.length` de `/api/publico/categorias`.
> - **Unidades disponíveis agora:** soma de `disponiveis_agora` dos itens da página. O campo é calculado em `itens-publico.repositorio.js` com `quantidade_total - empréstimos ativos agora`, usando `GREATEST(..., 0)`.
>
> Detalhe importante: "agora" usa comparação inclusiva (`inicio <= CURRENT_DATE AND data_prevista >= CURRENT_DATE`), diferente da RN04, que olha um período futuro.

## Exercício 2 — O que o aluno vê no cabeçalho

Entre como aluno (`184.726.395-09` / `Aluno@2026`). Liste os itens do menu. Depois entre como admin e compare. **Onde essa diferença é decidida?**

> **Resposta.** Aluno: Catálogo, Meus empréstimos. Admin: Catálogo, Meus empréstimos, Administração, Painel.
>
> A diferença é montada em `public/js/navegacao.js`, na função `montarCabecalho(usuario)`, que testa `usuario.perfil === 'ADMIN'`. O perfil vem de `GET /api/auth/eu`, que lê `req.session.usuario`.
>
> Isso é só interface. A autorização real está nos middlewares `exigirAdmin` das rotas. O teste `CT-03` prova que um aluno chamando a API diretamente recebe 403.

## Exercício 3 — Aluno abrindo o painel pela URL

Com a sessão de aluno ativa, digite `http://localhost:3000/painel.html`. **O que acontece, em ordem?** Qual status HTTP a API devolve?

> **Resposta.** O HTML é público e carrega. O JavaScript da página chama `GET /api/painel/resumo`. A rota tem `rotas.use(exigirLogin, exigirAdmin)`. Como o perfil é `ALUNO`, `exigirPerfil('ADMIN')` lança `ErroHttp(403)`. O `tratadorDeErros` responde `403` com "Esta ação exige o perfil ADMIN". A tela mostra a mensagem de acesso negado.
>
> Ou seja: esconder o link não é a proteção. A proteção é o 403 no servidor.

## Exercício 4 — Onde está a rota de aprovar

Localize a rota `PATCH /api/emprestimos/:id/aprovar`. **Quais middlewares rodam antes do controlador?** Em que ordem?

> **Resposta.** Em `src/routes/emprestimos.rotas.js`:
>
> 1. `rotas.use(exigirLogin)` — vale para o roteador inteiro;
> 2. `exigirAdmin` — específico da rota;
> 3. `asyncHandler(controlador.aprovar)`.
>
> O `asyncHandler` não é autorização: é o wrapper que captura rejeições de `async` e as manda para o tratador de erros.

## Exercício 5 — 201, 200 ou 204?

Para cada ação, diga o status de sucesso e **por quê**:

a) criar conta; b) listar catálogo; c) desativar item; d) sair (logout); e) aprovar empréstimo.

> **Resposta.**
>
> | Ação | Status | Motivo |
> |---|---|---|
> | criar conta | **201** | criou um recurso novo |
> | listar catálogo | **200** | consulta bem-sucedida com corpo |
> | desativar item | **204** | deu certo e não há corpo para devolver |
> | logout | **204** | sessão destruída, nada a retornar |
> | aprovar | **200** | atualização de recurso existente, com o registro atualizado no corpo |
>
> `201` cria, `200` devolve, `204` confirma sem corpo. A distinção aparece nos controladores.

## Exercício 6 — CPF inválido na API

Sem usar a tela, envie um cadastro com CPF `12345678900`:

```bash
curl -i -X POST http://localhost:3000/api/auth/cadastro \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Teste","cpf":"12345678900","senha":"Teste@123"}'
```

**Qual status e qual mensagem?** Em qual camada a validação acontece? O banco chegaria a ser consultado?

> **Resposta.** Status **400**, mensagem "Informe um CPF válido, com 11 dígitos e o dígito verificador correto.".
>
> A validação está em `usuarios.servico.js`, chamando `validarCpf` de `utils/validacao.js`. O serviço lança `ErroHttp(400)` **antes** de qualquer consulta ao banco. O `CHECK` do banco é a segunda barreira, não a primeira.
>
> Se o CPF fosse válido mas já existisse, aí sim haveria consulta e a resposta seria **409**.

## Exercício 7 — Duas listagens parecidas

Compare `GET /api/publico/itens` e `GET /api/itens`. **Quais diferenças de autenticação, campos e repositório?**

> **Resposta.**
>
> | Aspecto | `/api/publico/itens` | `/api/itens` |
> |---|---|---|
> | Autenticação | nenhuma | `exigirLogin` |
> | Repositório | `itens-publico.repositorio.js` | `itens.repositorio.js` |
> | Campos | só catálogo (nome, descrição, categoria, localização, quantidade, disponibilidade) | inclui `id`, `estado`, `ativo` e campos internos |
> | Filtro de disponibilidade | não tem | tem `disponivel=true/false` |
> | Dados de usuário | nunca | não nesta rota, mas o repositório autenticado tem acesso a mais contexto |
>
> A separação é minimização de dados: a vitrine não pode vazar nome ou CPF nem por acidente. Há teste automatizado para isso.

## Exercício 8 — O cookie

Abra o DevTools → Application → Cookies depois de logar. **Qual o nome do cookie? Quais flags? Onde isso é configurado? O que cada flag impede?**

> **Resposta.** Nome `emprestalab.sid`, configurado em `src/config/sessao.js`.
>
> - `HttpOnly`: JavaScript não lê o cookie (mitiga XSS de roubo de sessão).
> - `SameSite=Lax`: outro site não dispara POST autenticado (mitiga CSRF).
> - `Secure`: só trafega em HTTPS; em produção é `true` porque `NODE_ENV=production`.
> - `Max-Age`: 8 horas; `rolling: true` renova a cada resposta.
>
> O valor do cookie é um identificador opaco. A senha e o perfil ficam na tabela `sessoes`, no servidor.

---

# Bloco 2 — Regras de negócio

## Exercício 9 — Calcular a devolução

Um aluno solicita retirada em `2026-12-03`. **Qual a data prevista de devolução?** Onde isso é calculado? O aluno pode escolher outro prazo pela tela?

> **Resposta.** `2026-12-10`, sete dias corridos. `PRAZO_PADRAO_DIAS = 7` em `emprestimos.servico.js`, e `somarDias(inicio, 7)` em `utils/validacao.js` faz a conta em UTC para evitar problema de fuso.
>
> O aluno **não** escolhe o prazo. O formulário só envia `item_id` e `data_inicio_prevista`; o servidor calcula `data_prevista`. Se a tela mandasse um prazo, seria ignorado.

## Exercício 10 — Períodos encostados

O item X tem um empréstimo aprovado de `2026-12-01` a `2026-12-08` (devolução prevista). Um novo pedido quer retirar em `2026-12-08` e devolver em `2026-12-15`. **Há conflito?** Justifique com a comparação.

> **Resposta.** **Não há conflito.** A regra é `início A < fim B E fim A > início B`.
>
> - A (existente): início 01/12, fim 08/12.
> - B (novo): início 08/12, fim 15/12.
> - `01/12 < 15/12` → verdadeiro.
> - `08/12 > 08/12` → **falso**.
>
> Como uma das condições falha, não há sobreposição. Os períodos se encostam: o dia 08 pertence ao novo empréstimo, e o antigo devolve no início do dia 08. É por isso que a comparação é estrita.

## Exercício 11 — Contar unidades

Um item tem `quantidade_total = 5`. No período pedido, existem 2 empréstimos `APROVADO` e 1 `RETIRADO` que se sobrepõem. **Quantas unidades estão disponíveis?** E se existissem 6 sobrepostos?

> **Resposta.** `5 − 3 = 2` disponíveis. Com 6 sobrepostos, a conta daria `−1`; o serviço recusa porque `disponiveis <= 0`. O campo `disponiveis_agora` usa `GREATEST(..., 0)` para nunca exibir número negativo, mas a RN04 trabalha com o valor real para decidir.
>
> Status que contam: `APROVADO` e `RETIRADO`. `SOLICITADO` **não** reserva unidade; se reservasse, uma solicitação não aprovada bloquearia o item sem decisão do admin.

## Exercício 12 — O que é uma "solicitação viva"

A RN11 impede duas solicitações vivas do mesmo aluno para o mesmo item. **Quais status contam como vivas?** Por que `RETIRADO` não entra? **Que efeito colateral isso permite?**

> **Resposta.** A consulta `contarSolicitacoesVivasDoItem` conta `SOLICITADO` e `APROVADO`.
>
> `RETIRADO` não entra porque o empréstimo já está em andamento; uma nova solicitação seria um novo empréstimo, não uma duplicata do pedido. O objetivo da RN11 é evitar dois pedidos pendentes iguais, que confundiriam o admin.
>
> **Efeito colateral:** um aluno sem atraso pode pedir outra unidade do mesmo item enquanto uma está com ele. Se isso for indesejado, a regra deveria incluir `RETIRADO`. É uma decisão de escopo, não um bug acidental — e saber nomeá-la vale ponto.

## Exercício 13 — Aluno em atraso

Carlos tem um empréstimo `RETIRADO` com `data_prevista` cinco dias atrás. Ele tenta solicitar outro item. **Qual verificação barra? Qual status e qual mensagem?** O que acontece se ele devolver o atrasado?

> **Resposta.** A RN06, em `solicitar()`, chama `contarAtrasosDoUsuario`. A consulta conta `status = 'RETIRADO' AND data_prevista < CURRENT_DATE`. Como há 1, o serviço lança **409** com "Você tem 1 empréstimo(s) em atraso. Devolva o item antes de solicitar outro." e inclui o detalhe `emprestimos_em_atraso`.
>
> Depois da devolução, o status vira `DEVOLVIDO`, a contagem cai para zero e ele pode solicitar novamente. A devolução atrasada é permitida de propósito: o item precisa voltar.

## Exercício 14 — Aprovar quando a última unidade sumiu

O aluno A solicita a última unidade. Antes do admin aprovar, o aluno B solicita e o admin aprova B. Agora o admin tenta aprovar A. **O que acontece?** Onde está o código?

> **Resposta.** `aprovar()` em `emprestimos.transicoes.servico.js` recalcula `calcularDisponibilidade` com o período de A. Como B já ocupa a unidade, `disponiveis <= 0`, e o serviço lança **409**: "Não há mais unidades livres deste item no período pedido. Recuse a solicitação ou recoloque o item em outra data."
>
> A aprovação **não** confia na disponibilidade do momento da solicitação. Ela reconfere. Isso está coberto pelo teste `CT-06`.

## Exercício 15 — Cancelar depois da retirada

Um empréstimo está `RETIRADO`. O aluno tenta cancelar. **Qual status e qual mensagem?** E se estivesse `APROVADO`?

> **Resposta.** `checarTransicao(emprestimo, 'cancelar')` aceita apenas `SOLICITADO` ou `APROVADO`. Em `RETIRADO`, lança **409**: "Esta ação não vale para um empréstimo com status RETIRADO. O registro precisa estar como SOLICITADO ou APROVADO."
>
> Em `APROVADO`, o cancelamento é permitido. Depois da retirada, o caminho é devolver: o item já saiu do laboratório.

## Exercício 16 — Devolução com estado RUIM

O admin registra devolução com `estado: "RUIM"` e `observacao: ""`. **O que acontece?** E com `estado: "BOM"` e observação vazia?

> **Resposta.** Com `RUIM` e observação vazia, o serviço lança **400**: "Como o item não voltou em boas condições, descreva a ocorrência (pelo menos 5 caracteres)." É a RN13.
>
> Com `BOM`, a observação é opcional e pode ficar `null`. A regra existe para criar registro que justifique conserto ou cobrança.

## Exercício 17 — Desativar um item com histórico

O admin desativa um item que já foi emprestado 10 vezes. **O item some do banco?** O histórico continua? O que muda na disponibilidade?

> **Resposta.** Não some. `desativar()` faz `UPDATE itens SET ativo = FALSE`, exclusão lógica (RN08). O registro e os 10 empréstimos continuam. O item sai do catálogo porque as consultas filtram `i.ativo = TRUE`.
>
> A quantidade não é zerada. O histórico continua coerente, e o item poderia ser reativado no futuro. Apagar de verdade quebraria a FK de `emprestimos` (`ON DELETE RESTRICT`). O teste `CT-09` verifica isso.

## Exercício 18 — Excluir categoria com itens

O admin tenta excluir a categoria "Sensores", que tem 3 itens. **Qual status e mensagem?** Qual constraint do banco também barraria?

> **Resposta.** O serviço `categorias.servico.remover` conta os itens e lança **409**: "Esta categoria possui 3 item(ns) vinculado(s). Mova ou desative esses itens antes de excluir a categoria."
>
> No banco, a FK `itens.categoria_id REFERENCES categorias(id) ON DELETE RESTRICT` também impede. Se o serviço falhar, o PostgreSQL devolve o código `23503`, que o middleware traduz para 409. Duas barreiras independentes.

---

# Bloco 3 — Banco de dados

## Exercício 19 — Escrever a consulta da RN04

Escreva a consulta que conta quantas unidades do item `3` estão comprometidas entre `2026-12-01` e `2026-12-08`.

> **Resposta.**
>
> ```sql
> SELECT count(*)::int AS comprometidas
>   FROM emprestimos
>  WHERE item_id = 3
>    AND status IN ('APROVADO', 'RETIRADO')
>    AND COALESCE(data_retirada, data_inicio_prevista) < DATE '2026-12-08'
>    AND data_prevista > DATE '2026-12-01';
> ```
>
> Note a assimetria proposital: o início usa `COALESCE` porque um `APROVADO` ainda não tem `data_retirada`; o fim é sempre `data_prevista`. As comparações são estritas.

## Exercício 20 — Por que não existe coluna "atrasado"

Explique a decisão e escreva a expressão SQL que calcula o atraso de um empréstimo.

> **Resposta.** Porque atraso é **derivado** de `status` e `data_prevista` em relação a `CURRENT_DATE`. Guardar uma coluna exigiria um processo para atualizá-la; se o processo falhasse, o dado mentiria. A view `vw_emprestimos` calcula:
>
> ```sql
> (status = 'RETIRADO' AND data_prevista < CURRENT_DATE) AS atrasado,
> CASE WHEN status = 'RETIRADO'
>      THEN (data_prevista - CURRENT_DATE)
>      ELSE NULL END AS dias_restantes
> ```
>
> `dias_restantes` fica negativo quando há atraso. O sinal já informa a situação.

## Exercício 21 — O que a view devolve

Para um empréstimo `RETIRADO` com `data_prevista = CURRENT_DATE - 3`, o que a view devolve em `atrasado` e `dias_restantes`? E para um `DEVOLVIDO`?

> **Resposta.** Para o `RETIRADO` atrasado: `atrasado = true`, `dias_restantes = -3`.
>
> Para um `DEVOLVIDO`: `atrasado = false` (a condição exige `status = 'RETIRADO'`) e `dias_restantes = NULL` (o `CASE` só calcula para `RETIRADO`). Um empréstimo devolvido não está mais em atraso, mesmo que tenha sido devolvido tarde; o fato histórico fica em `data_devolucao`.

## Exercício 22 — O índice da disponibilidade

Qual índice atende a consulta da RN04? **Por que ele é composto por duas colunas?** O que aconteceria sem ele?

> **Resposta.** `idx_emprestimos_item ON emprestimos (item_id, status)`.
>
> A consulta filtra por `item_id` e por `status IN (...)`. Um índice composto permite localizar as linhas do item e, dentro delas, filtrar os status sem varrer a tabela. Só `item_id` já ajudaria, mas o composto reduz mais.
>
> Sem índice, o PostgreSQL faria *sequential scan*: leria todos os empréstimos para achar os de um item. Com histórico grande, isso degradaria a latência do catálogo e da aprovação.

## Exercício 23 — Por que `::text` nas datas

A view converte `data_prevista::text`. **Por que não devolver `DATE` direto?** O que o driver `pg` faria?

> **Resposta.** O driver `pg` converte colunas `DATE` em objetos `Date` do JavaScript, aplicando fuso. Isso pode deslocar o dia em um horário específico e quebraria o contrato da API, que promete `AAAA-MM-DD`. O `::text` faz o PostgreSQL devolver a string já no formato correto, sem passar por `Date`.
>
> O mesmo cuidado aparece em `CAMPOS_EMPRESTIMO` e nas consultas de atraso. É um detalhe pequeno que evita bug de um dia na demonstração.

## Exercício 24 — Inserir status inválido direto no banco

Tente:

```sql
INSERT INTO emprestimos (usuario_id, item_id, data_inicio_prevista, data_prevista, status)
VALUES (1, 1, CURRENT_DATE, CURRENT_DATE + 7, 'EMPRESTADO');
```

**O que acontece?** Qual código de erro o middleware traduziria?

> **Resposta.** O PostgreSQL recusa pela constraint `emprestimos_status_valido`, com código `23514` (violação de CHECK). O middleware `tratadorDeErros` traduz `23514` para **400**: "Um dos valores enviados não atende às regras do banco de dados."
>
> Isso mostra a defesa em profundidade: mesmo fora da aplicação, o banco não aceita um estado que o domínio não prevê.

## Exercício 25 — Apagar usuário com empréstimo

Tente `DELETE FROM usuarios WHERE id = 2` (Ana, que tem empréstimos). **O que acontece?** Por quê?

> **Resposta.** O PostgreSQL recusa com código `23503` (violação de FK). `emprestimos.usuario_id REFERENCES usuarios(id) ON DELETE RESTRICT` impede apagar um usuário que tem histórico.
>
> O middleware traduz para **409**: "Este registro está vinculado a outros dados e não pode ser removido." A alternativa seria `CASCADE`, que apagaria o histórico — inaceitável para o domínio.

## Exercício 26 — Por que o seed é idempotente

O `seed.sql` usa `ON CONFLICT DO NOTHING` e `CURRENT_DATE`. **Explique as duas escolhas.** O que aconteceria se o seed usasse datas fixas como `2026-11-20`?

> **Resposta.** `ON CONFLICT DO NOTHING` permite rodar `npm run db:init` várias vezes sem duplicar usuários, categorias e itens. As chaves únicas (CPF, nome de categoria) fazem o banco ignorar o que já existe.
>
> `CURRENT_DATE` mantém a demonstração coerente em qualquer dia: sempre há um empréstimo atrasado (`CURRENT_DATE - 5`), um no prazo (`+2`), uma solicitação pendente (`+2`) e um histórico (`-30`). Com datas fixas, no dia da defesa o "atrasado" poderia estar no futuro e a demo perderia o sentido.

---

# Bloco 4 — Código e depuração

## Exercício 27 — Seguir a requisição

Descreva o caminho completo de `GET /api/itens/4`, citando **seis arquivos** diferentes.

> **Resposta.**
>
> 1. `src/app.js` — monta o Express, sessão e estáticos.
> 2. `src/routes/index.js` — monta `/api/itens`.
> 3. `src/routes/itens.rotas.js` — casa `GET /:id`, aplica `exigirLogin`.
> 4. `src/middlewares/autenticacao.js` — valida a sessão.
> 5. `src/controllers/itens.controlador.js` — valida o id e chama o serviço.
> 6. `src/services/itens.servico.js` — busca item, períodos e decide bloqueio.
> 7. `src/repositories/itens.repositorio.js` — executa o SQL.
> 8. `src/middlewares/erros.js` — só entra se algo falhar.
>
> Se o item não existir, o serviço lança `ErroHttp(404)` e o passo 8 responde JSON.

## Exercício 28 — O que o `asyncHandler` evita

Remova o `asyncHandler` de uma rota assíncrona e faça o serviço lançar um erro. **O que acontece?** Por que o Express 4 não resolve sozinho?

> **Resposta.** A rejeição da Promise não é capturada pelo Express 4. Ela vira *unhandled promise rejection*; a requisição não recebe resposta e o processo pode registrar um aviso ou encerrar, dependendo da versão do Node. O cliente fica pendurado até o timeout.
>
> `asyncHandler` faz `Promise.resolve(manipulador(...)).catch(proximo)`, entregando o erro ao `tratadorDeErros`. É a ponte entre `async/await` e o modelo de callbacks do Express 4.

## Exercício 29 — A ordem das rotas

Se em `itens.rotas.js` a linha `rotas.get('/localizacoes', ...)` fosse movida para depois de `rotas.get('/:id', ...)`, o que aconteceria ao abrir `/api/itens/localizacoes`?

> **Resposta.** O Express casaria `/:id` primeiro, com `id = "localizacoes"`. O controlador `lerId` tentaria `inteiroPositivo("localizacoes")`, receberia `null` e lançaria **400** "Identificador inválido". A rota correta nunca seria alcançada.
>
> Por isso rotas literais vêm antes das paramétricas. O mesmo vale para `/meus` antes de `/:id` em empréstimos.

## Exercício 30 — Adicionar um novo status

Suponha que o laboratório queira um status `EM_ANALISE`, entre `SOLICITADO` e `APROVADO`. **Liste todos os lugares que precisariam mudar.** Não escreva o código; faça o inventário.

> **Resposta.**
>
> 1. `db/schema.sql` — o `CHECK` de `emprestimos.status`.
> 2. `src/services/emprestimos.transicoes.servico.js` — a tabela `TRANSICOES` e as ações.
> 3. `src/repositories/emprestimos.repositorio.js` — ordenação de `listarMeus` e eventuais filtros.
> 4. `src/repositories/painel.repositorio.js` — se o painel contar o novo estado.
> 5. `public/js/meus-emprestimos.js` e `admin-fila.js` — rótulos, cores e botões.
> 6. `public/css/estados.css` — selo visual.
> 7. `docs/02-requisitos.md`, `docs/03-api.md` e testes.
>
> **Lição:** status não é só uma string; é um conceito que atravessa banco, serviço, interface e documentação. Se a resposta parar no schema, está incompleta.

## Exercício 31 — Mudar o prazo para 10 dias

O professor pede prazo de 10 dias. **O que muda?** Onde estão os números 7 espalhados?

> **Resposta.**
>
> - `PRAZO_PADRAO_DIAS = 7` em `emprestimos.servico.js` (fonte principal);
> - `PRAZO_PADRAO_DIAS = 7` também em `itens.servico.js` (usado na próxima data livre);
> - textos de documentação e da tela que dizem "7 dias";
> - testes que esperam `data_inicio + 7`.
>
> O ideal seria uma constante compartilhada em `src/config/` ou `src/utils/`. Hoje há duplicação; mudar o prazo exige tocar nos dois serviços. **Isso é uma resposta honesta e boa:** mostra que você conhece o código e sabe o que melhoraria.

## Exercício 32 — SQL Injection

Mostre como a consulta de login seria escrita de forma **insegura** e como o projeto escreve de forma **segura**. Por que a versão segura funciona?

> **Resposta.** Insegura (nunca faça):
>
> ```js
> consultar(`SELECT * FROM usuarios WHERE cpf = '${cpf}'`);
> ```
>
> Com `cpf = "' OR '1'='1"`, a condição vira sempre verdadeira e o login passa sem senha.
>
> Segura:
>
> ```js
> consultar('SELECT id, nome, cpf, senha_hash, perfil FROM usuarios WHERE cpf = $1', [cpf]);
> ```
>
> O driver envia o texto do SQL e os valores em canais separados. O PostgreSQL compila o plano com `$1` como parâmetro e trata o valor como dado, nunca como comando. Não há concatenação, então não há como "fechar aspas".

## Exercício 33 — `saveUninitialized: false`

O que acontece se `saveUninitialized` for `true`? Por que o projeto deixa `false`?

> **Resposta.** Com `true`, toda visita — inclusive de quem não logou — cria uma linha em `sessoes` e um cookie. Isso enche a tabela, dificulta medir usuários reais e permite *session fixation* mais facilmente.
>
> Com `false`, a sessão só é gravada quando algo é colocado nela (no login/cadastro). `resave: false` completa a economia: a sessão não é regravada se não mudou.

## Exercício 34 — `Cache-Control: no-store`

Por que HTML, CSS e JavaScript são servidos com `no-store`, mas imagens e fontes não?

> **Resposta.** Durante o desenvolvimento e a apresentação, o sistema muda com frequência. Se o navegador guardasse um JavaScript antigo, a tela poderia chamar uma API que já mudou — e o bug seria confuso. `no-store` garante que a versão do disco seja sempre usada.
>
> Imagens e fontes mudam pouco e podem usar o cache padrão, reduzindo tráfego. O custo do `no-store` é mais requisições; o benefício é consistência na demo.

---

# Bloco 5 — Defesa

## Exercício 35 — 409 ou 422?

Classifique e justifique:

a) data de retirada ontem; b) item sem unidade no período; c) CPF já cadastrado; d) `data_inicio_prevista = "2026-02-31"`; e) aprovar um empréstimo já devolvido.

> **Resposta.**
>
> | Caso | Status | Por quê |
> |---|---|---|
> | a | **422** | o valor é inválido por si (data passada) |
> | b | **409** | o valor é válido, mas o estado do laboratório não permite |
> | c | **409** | conflito com um registro existente (UNIQUE) |
> | d | **422** | a data não existe no calendário |
> | e | **409** | conflito com o estado atual (transição inválida) |
>
> A regra mental: **422 = o dado está errado; 409 = o mundo está errado para esse dado.**

## Exercício 36 — Sessão no banco ou JWT?

Compare as duas abordagens para este projeto. **Qual foi escolhida e por quê?** Qual o custo?

> **Resposta.** O projeto usa sessão no PostgreSQL (`connect-pg-simple`).
>
> | Critério | Sessão no banco | JWT |
> |---|---|---|
> | Revogar acesso | `DELETE` na linha, imediato | precisa de blacklist ou expiração curta |
> | Reinício do servidor | sobrevive | sobrevive (stateless) |
> | Escala horizontal | qualquer instância lê o banco | trivial |
> | Complexidade | baixa | assinatura, expiração, refresh, revogação |
> | Dado sensível no cliente | não (só id opaco) | cuidado com payload |
>
> Para um sistema de um servidor, com necessidade de logout real e demo estável, sessão no banco é mais simples e mais fácil de defender. JWT seria melhor se houvesse muitos serviços independentes.

## Exercício 37 — A corrida da última unidade

Duas requisições chegam no mesmo milissegundo, cada uma vê "1 disponível" e ambas criam solicitação. **O que o código atual faz?** Como corrigir? Qual o trade-off?

> **Resposta.** O código atual não bloqueia a linha nem usa isolamento serializável. As duas podem ler o mesmo `count` e inserir. A janela é pequena, mas existe.
>
> Correções:
>
> 1. `BEGIN ISOLATION LEVEL SERIALIZABLE` + retry em `40001`;
> 2. `SELECT ... FOR UPDATE` na linha do item antes de contar;
> 3. *advisory lock* por `item_id`;
> 4. constraint de exclusão (complexa com quantidade > 1).
>
> Trade-off: lock reduz concorrência e adiciona complexidade; serializável exige retry. Para o volume do laboratório, o risco é baixo, mas a resposta correta é reconhecer a janela, não negá-la.

## Exercício 38 — Status sem notificação

Em `aprovar()`, o sistema faz `mudarStatus` e depois `notificar`. Se o banco cair entre as duas, **qual é o estado?** Como corrigir?

> **Resposta.** O status fica `APROVADO`, mas o aluno não recebe aviso. As duas escritas são independentes.
>
> Correção: envolver as duas em `emTransacao`, que já existe em `src/config/db.js`:
>
> ```js
> await emTransacao(async (cliente) => {
>   await emprestimos.mudarStatus(..., cliente);
>   await notificacoes.notificar(..., cliente);
> });
> ```
>
> Isso exige que os repositórios aceitem um cliente opcional, em vez de usar o pool global. É uma refatoração pequena, mas real. Alternativa: *outbox pattern*, com uma tabela de eventos e um processo que envia depois.

## Exercício 39 — O que quebra com 10 mil usuários

Cite **três** gargalos concretos e a correção de cada um.

> **Resposta.**
>
> 1. **Polling do sino:** 10 mil usuários × 1 requisição/30 s ≈ 333 req/s só de notificações. Correção: WebSocket/SSE ou aumentar o intervalo com *backoff*.
> 2. **Pool de conexões:** cada instância serverless abre até 10; muitas instâncias estouram o limite do PostgreSQL. Correção: pooler (PgBouncer/Neon pooler) e `max` menor.
> 3. **Agregações do painel:** `count(*)` e `GROUP BY` sobre histórico crescente ficam lentos. Correção: views materializadas, cache ou tabela de estatísticas.
>
> Outros: `count(*)` da disponibilidade por requisição; ausência de paginação em "meus empréstimos"; notificações sem fila.

## Exercício 40 — Os três limites que você admite

Escolha **três** limitações do projeto, explique o impacto e a correção. **Não escolha limitações triviais** (tipo "não tem tema escuro").

> **Resposta possível.**
>
> 1. **Sem rate limit no login.** Permite força bruta de senha. Correção: middleware que conta tentativas por IP/CPF e atrasa ou bloqueia.
> 2. **Sem regeneração de sessão no login.** Um atacante que fixe um `sid` antes do login pode reutilizá-lo depois. Correção: `req.session.regenerate()` após autenticar.
> 3. **Transição e notificação não atômicas.** Pode gerar status sem aviso. Correção: `emTransacao` com cliente compartilhado.
>
> Uma quarta boa: **CPF não comprova vínculo institucional**; qualquer CPF válido cria conta. Correção: integração com a base da UFAM ou aprovação manual.
>
> **Postura:** não dizer "está tudo pronto". Dizer "estes são os limites, este é o impacto, esta é a correção" demonstra domínio.

---

# Gabarito rápido

| # | Tema | Nível do manual |
|---|---|---|
| 1 | vitrine e números | 8 |
| 2 | cabeçalho por perfil | 7, 13 |
| 3 | 403 no painel | 7 |
| 4 | cadeia de middlewares | 2, 7 |
| 5 | status HTTP | 3 |
| 6 | CPF inválido | 3, 4 |
| 7 | vitrine vs catálogo | 8 |
| 8 | cookie e flags | 6 |
| 9 | prazo de 7 dias | 9 |
| 10 | intervalos encostados | 9 |
| 11 | contagem de unidades | 9 |
| 12 | solicitação viva | 10 |
| 13 | RN06 | 9, 10 |
| 14 | revalidação | 9 |
| 15 | cancelamento | 10 |
| 16 | RN13 | 10 |
| 17 | exclusão lógica | 5 |
| 18 | categoria com itens | 5, 10 |
| 19 | SQL da RN04 | 9 |
| 20 | atraso derivado | 5 |
| 21 | view | 5 |
| 22 | índice | 5 |
| 23 | `::text` e fuso | 5 |
| 24 | CHECK | 5 |
| 25 | FK RESTRICT | 5 |
| 26 | seed idempotente | 5 |
| 27 | caminho da requisição | 2 |
| 28 | `asyncHandler` | 3 |
| 29 | ordem de rotas | 3 |
| 30 | novo status | 10 |
| 31 | mudar prazo | 9 |
| 32 | SQL Injection | 5 |
| 33 | sessão | 6 |
| 34 | cache | 2, 15 |
| 35 | 409 vs 422 | 3 |
| 36 | sessão vs JWT | 6, 16 |
| 37 | corrida | 9, 16 |
| 38 | atomicidade | 5, 11 |
| 39 | escala | 16 |
| 40 | limites | 16 |

---

**Anterior:** [Manual técnico](02-manual-tecnico.md) · **Próximo:** [Perguntas da banca](04-perguntas-da-banca.md)
