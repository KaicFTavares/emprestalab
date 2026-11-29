# 02 — Requisitos do EmprestaLab

> Documento de requisitos (Fase 1). Complementa a proposta (`01-proposta.md`) e é a
> fonte da verdade para implementação, testes e relatório final.

## 1. Visão

O EmprestaLab registra e controla o empréstimo de componentes e equipamentos de
laboratório do ICET, respondendo a três perguntas que hoje só se resolvem informalmente:
**o item existe? onde está? está disponível no período que eu preciso?**

## 2. Atores

| Ator | Descrição | Como se autentica |
|---|---|---|
| Visitante | Qualquer pessoa, sem conta | Não se autentica; acessa apenas a vitrine pública |
| Aluno | Discente com cadastro aprovado automaticamente | E-mail e senha (sessão) |
| Administrador | Técnico, professor responsável ou coordenação | E-mail e senha (sessão) |

## 3. Regras de negócio

Herdadas da proposta e complementadas nesta fase.

| Código | Regra | Onde é garantida |
|---|---|---|
| RN01 | O e-mail do usuário é único | `UNIQUE` em `usuarios.email` + `usuarios.servico.js` |
| RN02 | A senha é armazenada apenas como hash bcrypt | `services/usuarios.servico.js` + `bcryptjs` |
| RN03 | Apenas Administrador aprova, recusa, retira e devolve | `middlewares/autorizacao.js` |
| RN04 | Um empréstimo só é aceito se houver unidade disponível no período | `services/emprestimos.disponibilidade.servico.js` + repositório de itens |
| RN05 | O prazo padrão é de 7 dias corridos a partir da retirada prevista | `services/emprestimos.servico.js` |
| RN06 | Usuário com empréstimo atrasado não abre nova solicitação | `services/emprestimos.servico.js` + `emprestimos.repositorio.js` |
| RN07 | A devolução registra data e estado de conservação | `services/emprestimos.transicoes.servico.js` |
| RN08 | Item com histórico não é apagado fisicamente | `DELETE` lógico (`ativo = false`) em `itens.repositorio.js` |
| RN09 | Item com quantidade zero continua visível, mas indisponível | `services/itens.servico.js` |
| RN10 | Solicitação com data de retirada no passado é rejeitada | `services/emprestimos.servico.js` + `utils/validacao.js` |
| RN11 | O mesmo aluno não pode ter duas solicitações vivas para o mesmo item | `emprestimos.repositorio.js` |
| RN12 | Recusa exige motivo, com no mínimo 5 caracteres | `services/emprestimos.transicoes.servico.js` |
| RN13 | Devolução com estado diferente de "Bom" gera registro de ocorrência na observação | `services/emprestimos.transicoes.servico.js` |

### 3.1 RN04 em detalhe (regra central)

Seja um item com `quantidade_total = Q` e um período solicitado `[a, b)`. As unidades
comprometidas são os empréstimos com status `APROVADO` ou `RETIRADO` cujo período
`[x, y)` se sobrepõe a `[a, b)`:

```
x = COALESCE(data_retirada, data_inicio_prevista)   -- início efetivo ou previsto
y = data_prevista                                   -- devolução prevista
sobrepõe  ⇔  x < b AND y > a                        -- intervalos semiabertos
disponível ⇔  Q - COUNT(sobrepostos) > 0
```

A comparação é **estrita** (`x < b` e `y > a`) para que intervalos que apenas se
encostam (devolução no dia 10, nova retirada no dia 10) **não** sejam tratados como
conflito. Esse é o caso de teste `CT-04`.

## 4. Requisitos funcionais

| Código | Requisito | Ator | Prioridade |
|---|---|---|---|
| RF01 | Cadastrar-se com nome, e-mail e senha | Visitante | Must |
| RF02 | Autenticar-se e encerrar sessão | Aluno/Admin | Must |
| RF03 | Consultar o próprio perfil e perfil de acesso | Ambos | Must |
| RF04 | Cadastrar, editar, listar e desativar categorias | Admin | Must |
| RF05 | Cadastrar, editar, listar e desativar itens, com localização e quantidade | Admin | Must |
| RF06 | Buscar itens por nome, filtrar por categoria, localização e disponibilidade | Aluno/Admin | Must |
| RF07 | Consultar a disponibilidade de um item em um período | Aluno/Admin | Must |
| RF08 | Solicitar empréstimo informando a data de retirada | Aluno | Must |
| RF09 | Aprovar ou recusar solicitações | Admin | Must |
| RF10 | Registrar retirada e devolução, com estado de conservação | Admin | Must |
| RF11 | Cancelar solicitação própria antes da retirada | Aluno | Must |
| RF12 | Consultar os próprios empréstimos, com situação (ativo, atrasado, devolvido) | Aluno | Must |
| RF13 | Consultar todos os empréstimos com filtro por status | Admin | Must |
| RF14 | Visualizar painel com contadores, atrasados e itens mais usados | Admin | Must |
| RF15 | Bloquear nova solicitação para usuário em atraso, informando o motivo | Sistema | Must |
| RF16 | Exibir linha do tempo de disponibilidade do item | Aluno/Admin | Should |
| RF17 | Gerar etiqueta com QR code que leva à página do item | Admin | Should |
| RF18 | Receber notificações internas (aprovação, recusa, atraso, devolução) | Aluno/Admin | Should |
| RF19 | Consultar vitrine pública do catálogo sem login | Visitante | Should |
| RF20 | Paginar o catálogo | Aluno/Admin | Could |

## 5. Requisitos não funcionais

Todo RNF tem métrica e forma de verificação declaradas. Nenhum número foi inventado:
os valores vêm das metas da proposta (`01-proposta.md`, seção 7) ou de limites usuais de
usabilidade (WCAG 2.1 AA, contraste 4.5:1).

| Código | Categoria | Métrica | Como verificar |
|---|---|---|---|
| RNF01 | Desempenho | p95 < 500 ms em `GET /api/itens` com 500 itens e 50 filtros distintos | Script `tools/benchmark.mjs`, 200 requisições, relata p50/p95/p99 |
| RNF02 | Segurança | 100% das consultas parametrizadas; 0 senhas em texto puro | Revisão de código + `grep` por concatenação em SQL |
| RNF03 | Segurança | Cookie de sessão `httpOnly`, `SameSite=Lax`; senha com bcrypt custo 10 | Inspeção do `Set-Cookie` e do `schema.sql` |
| RNF04 | Segurança | 100% das rotas administrativas retornam 403 para perfil Aluno | Testes de integração |
| RNF05 | Usabilidade | Toda mensagem de erro indica causa **e** ação esperada | Revisão das respostas 400/409/422 |
| RNF06 | Responsividade | Layout sem rolagem horizontal entre 320 px e 1920 px | Verificação no DevTools em 320/768/1366/1920 |
| RNF07 | Acessibilidade | Contraste mínimo 4,5:1; todos os campos com `label`; fluxo principal navegável por teclado | `tools/contraste.mjs`, inspeção dos rótulos e tabulação manual |
| RNF08 | Confiabilidade | Dados persistem após reinício do servidor | Reiniciar o processo e refazer a consulta |
| RNF09 | Manutenibilidade | Nenhum arquivo de código da aplicação, da suíte ou das ferramentas de verificação de desempenho e acessibilidade acima de 250 linhas; camadas sem dependência invertida | `wc -l` + revisão de imports |
| RNF10 | Portabilidade | Executa com Node 20+ e PostgreSQL 16 em ambiente local | `README.md` reproduzido em máquina limpa |

## 6. Casos de uso principais

### UC01 — Solicitar empréstimo

- **Atores:** Aluno, Administrador
- **Pré-condições:** sessão ativa; item ativo e com quantidade maior que zero
- **Fluxo principal:**
  1. Aluno abre o catálogo e busca o item.
  2. Abre o item e confere a linha do tempo de disponibilidade.
  3. Informa a data de retirada desejada.
  4. Sistema calcula a devolução prevista (data prevista de retirada + 7 dias) e verifica RN04.
  5. Sistema grava a solicitação com status `SOLICITADO` e notifica os administradores.
  6. Aluno é informado do prazo e do status.
- **Fluxos alternativos:**
  - 4a. Sem unidade livre no período → 409 com a próxima data livre.
  - 4b. Aluno em atraso (RN06) → 409 com o empréstimo pendente identificado.
  - 4c. Data no passado → 422.
  - 4d. Solicitação duplicada viva para o mesmo item (RN11) → 409.
- **Pós-condições:** um registro em `emprestimos` com status `SOLICITADO`.

### UC02 — Aprovar solicitação

- **Ator:** Administrador
- **Pré-condições:** solicitação com status `SOLICITADO`
- **Fluxo principal:**
  1. Admin abre a fila de solicitações.
  2. Seleciona uma e confere item, aluno, período e disponibilidade.
  3. Aprova.
  4. Sistema revalida RN04 (o estado pode ter mudado desde a solicitação).
  5. Status passa a `APROVADO`; aluno recebe notificação.
- **Fluxo alternativo:** 3a. Recusa com motivo (RN12) → status `RECUSADO`.

### UC03 — Registrar retirada e devolução

- **Ator:** Administrador
- **Fluxo principal:**
  1. Admin registra a retirada: `data_retirada = CURRENT_DATE`, status `RETIRADO`.
  2. Na devolução, informa o estado de conservação e uma observação (RN07).
  3. Sistema grava `data_devolucao` e status `DEVOLVIDO`.
- **Regra derivada:** atraso é **calculado**, nunca armazenado
  (`status = 'RETIRADO' AND data_prevista < CURRENT_DATE`).

## 7. Histórias de usuário com critérios de aceite

| ID | História | Critério de aceite (Given/When/Then) |
|---|---|---|
| HU01 | Como aluno, quero saber se um item está livre no período que preciso | **Dado** um item com 1 unidade e um empréstimo aprovado de 10/03 a 17/03, **quando** consulto 12/03 a 19/03, **então** vejo "0 disponíveis" |
| HU02 | Como aluno, quero solicitar um item sem sair do catálogo | **Dado** um item disponível, **quando** confirmo a retirada para 20/03, **então** recebo 201 e a devolução prevista é 27/03 |
| HU03 | Como aluno em atraso, quero entender por que não posso solicitar | **Dado** um empréstimo retirado com previsão vencida, **quando** tento solicitar outro item, **então** recebo 409 com o item e a data em atraso |
| HU04 | Como administrador, quero ver o que está atrasado hoje | **Dado** três empréstimos retirados, dois vencidos, **quando** abro o painel, **então** vejo "2 atrasados" e a lista correspondente |
| HU05 | Como administrador, quero impedir que um item com histórico suma | **Dado** um item já emprestado, **quando** o desativo, **então** ele sai do catálogo mas o histórico continua consultável |
| HU06 | Como visitante, quero ver o catálogo sem criar conta | **Dado** que não estou autenticado, **quando** acesso a vitrine, **então** vejo nome, descrição, localização e disponibilidade, sem dados de usuários |

## 8. Matriz de rastreabilidade

### 8.1 Regras de negócio e requisitos funcionais

| RN | RF | Caso de uso | Implementação | Verificação automatizada |
|---|---|---|---|---|
| RN01 | RF01 | — | `usuarios.servico.js` + `UNIQUE` | CT-01 |
| RN02 | RF01, RF02 | — | `usuarios.servico.js` + bcrypt | CT-02 |
| RN03 | RF09, RF10, RF17 | UC02, UC03 | `middlewares/autorizacao.js` | CT-03 e teste do QR code |
| RN04 | RF07, RF08, RF09 | UC01, UC02 | `emprestimos.disponibilidade.servico.js` + repositório de itens | CT-04, CT-05, CT-06 |
| RN05 | RF08 | UC01 | `emprestimos.servico.js` | CT-07 |
| RN06 | RF15 | UC01 | `emprestimos.servico.js` + repositório de empréstimos | CT-08 |
| RN07 | RF10 | UC03 | `emprestimos.transicoes.servico.js` | CT-11 |
| RN08 | RF05 | — | Exclusão lógica no repositório de itens | CT-09 |
| RN09 | RF05, RF08 | UC01 | `itens.servico.js` | CT-15 |
| RN10 | RF08 | UC01 | `emprestimos.servico.js` + `validacao.js` | Teste `RN10` |
| RN11 | RF08 | UC01 | `emprestimos.repositorio.js` | CT-10 |
| RN12 | RF09 | UC02 | `emprestimos.transicoes.servico.js` | CT-12 |
| RN13 | RF10 | UC03 | `emprestimos.transicoes.servico.js` | CT-13 |

Os requisitos complementares também possuem evidência automatizada ou manual: RF02 (login/logout e sessão), RF04–RF06 (CRUD administrativo, busca e filtros), RF11 (cancelamento próprio), RF12–RF13 (histórico e fila), RF14 (painel), RF16 (linha do tempo), RF17 (QR code), RF18 (notificações), RF19 (vitrine pública) e RF20 (paginação). A consolidação está em `docs/05-matriz-de-testes.md`.

### 8.2 Requisitos não funcionais

| RNF | Evidência | Resultado |
|---|---|---|
| RNF01 | `tools/benchmark.mjs`, 500 itens, 50 filtros, 200 medições | p95 de 3,39 ms; meta de 500 ms aprovada |
| RNF02 | CT-02, revisão das queries e busca por SQL concatenado | Hash bcrypt confirmado; parâmetros usados nos repositories |
| RNF03 | `config/sessao.js`, `schema.sql` e inspeção do `Set-Cookie` | Cookie `httpOnly`, `SameSite=Lax`, 8 horas |
| RNF04 | CT-03 percorre todas as rotas exclusivas de ADMIN | Perfil ALUNO recebeu 403 em 13 rotas |
| RNF05 | Revisão das respostas 400/409/422 | Mensagens incluem causa e ação |
| RNF06 | Verificação visual no navegador em larguras usuais | Layout sem rolagem horizontal observada |
| RNF07 | `tools/contraste.mjs`, inspeção dos rótulos e tabulação manual | 17/17 pares com contraste ≥ 4,5:1 |
| RNF08 | Reinício do servidor e nova consulta | Sessões e dados persistiram |
| RNF09 | `wc -l` e revisão dos imports | Arquivos da aplicação, testes e ferramentas de verificação de desempenho e acessibilidade abaixo de 250 linhas |
| RNF10 | Reprodução pelo `README.md` em PostgreSQL 16 e Node 20+ | Ambiente local documentado e executado |

## 9. Decisões de escopo tomadas nesta fase

| # | Decisão | Justificativa | Custo estimado |
|---|---|---|---|
| E1 | Incluir os quatro diferenciais (RF16–RF19) | São baratos sobre a base já prevista e respondem ao critério de criatividade | +6 a 9 h |
| E2 | Páginas separadas por fluxo, sem SPA | Reduz estado no cliente, facilita explicar cada arquivo na arguição | — |
| E3 | Notificações internas por polling de 30 s | Evita WebSocket; atende RF18 com complexidade mínima | +2 h |
| E4 | Cancelamento de solicitação (RF11) | Evita registros órfãos que travariam a fila do administrador | +1 h |
| E5 | Corrigir o modelo: `data_inicio_prevista` | Sem essa coluna não é possível saber quando o item foi reservado antes da retirada; ver ADR-001 | +0 (uma coluna) |

Itens deliberadamente **fora** desta entrega: pagamento, envio de e-mail, upload de
arquivos, aplicativo mobile, integração com patrimônio, reserva de salas, renovação de
prazo e auditoria completa.
