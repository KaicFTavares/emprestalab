---
titulo: EmprestaLab
subtitulo: Relatório técnico do sistema web de gestão de empréstimos de componentes e equipamentos de laboratório
autor: Kaic Fernandes Tavares
matricula: 22351495
curso: Engenharia de Software
disciplina: Programação Web
professor: Prof. Antônio Alberto
cidade: Itacoatiara – AM
ano: 2026
natureza: Relatório técnico apresentado à disciplina de Programação Web, do Curso de Engenharia de Software do Instituto de Ciências Exatas e Tecnologia da Universidade Federal do Amazonas, como requisito parcial de avaliação.
resumo: Este relatório técnico documenta o desenvolvimento do EmprestaLab, sistema web realizado para responder à falta de visibilidade sobre a existência, localização e disponibilidade de componentes e equipamentos de laboratório do ICET/UFAM. A solução foi construída segundo um processo de engenharia de software que compreendeu descoberta, requisitos, modelagem relacional, arquitetura em camadas, implementação incremental e verificação. O sistema utiliza Node.js com Express, PostgreSQL, HTML5, CSS3 e JavaScript sem framework de interface. A arquitetura separa rotas, controladores, serviços e repositórios, com regras de negócio no servidor e consultas SQL parametrizadas. Foram implementados: autenticação por sessão persistida, vitrine pública, catálogo com filtros, cálculo de disponibilidade por período, fluxo de solicitação e devolução, notificações internas, administração, painel de indicadores e código QR administrativo. A avaliação automatizada compreendeu 24 testes de integração, todos aprovados. O benchmark local de 500 itens e 200 requisições mensuradas apresentou p50 de 2,36 ms, p95 de 3,39 ms e p99 de 4,05 ms, sem erros, atendendo à meta de p95 inferior a 500 ms. A verificação automatizada de contraste aprovou 17 de 17 pares segundo o critério WCAG 2.1 AA. O relatório também discute limitações, decisões de arquitetura e condições de reprodução da avaliação.
palavras_chave: Engenharia de software; Programação web; Node.js; Express; PostgreSQL; gestão de empréstimos.
---

## 1 INTRODUÇÃO

### 1.1 Contexto e problema

O uso compartilhado de sensores, microcontroladores, multímetros, kits de robótica e outros recursos de laboratório exige mais que controle de estoque. Cada unidade precisa ter localização, período de reserva, situação e responsável. A ausência dessa informação provoca consultas informais, decisões baseadas apenas na memória e solicitações duplicadas para o mesmo recurso.

O problema foi delimitado a partir de uma situação acadêmica concreta: durante uma disciplina, a ausência de um componente obrigou os estudantes a procurar colegas e professores até obter o item por empréstimo. O equipamento existia, mas faltava um registro único que respondesse às perguntas básicas: o item existe, onde está e está disponível no período desejado? A lacuna era, portanto, de informação e processo, não de aquisição de recursos.

O EmprestaLab foi estruturado para tornar o empréstimo rastreável desde a solicitação até a devolução. O catálogo público permite descoberta sem autenticação; a área autenticada calcula a disponibilidade; o administrador conduz as transições; e as notificações internas mantêm o usuário informado. O histórico preservado permite acompanhamento de atrasos, devoluções e estado de conservação.

### 1.2 Justificativa e objetivos

A solução é tecnicamente coerente com a disciplina porque combina modelagem relacional, API REST, autenticação, autorização, requisições assíncronas com a Fetch API e interface sem framework. O modelo conceitual relaciona usuários, itens, categorias e empréstimos, enquanto o modelo lógico acrescenta a entidade de notificação e uma visão (`view`) de cálculo derivado. A tabela de sessão é criada automaticamente pelo `connect-pg-simple`. A regra central de disponibilidade exige comparação de intervalos e agregação de unidades comprometidas, o que evidencia o uso do banco relacional.

O objetivo geral foi desenvolver um sistema web funcional para gestão dos empréstimos de laboratório. Os objetivos específicos foram:

- levantar regras de negócio e requisitos verificáveis;
- modelar o domínio e implementar o esquema no PostgreSQL;
- autenticar usuários e separar permissões de aluno e administrador;
- implementar CRUD de categorias e itens, consulta, busca e filtros;
- calcular disponibilidade por período e identificar próxima data livre;
- implementar o fluxo de solicitação, aprovação, recusa, retirada, devolução e cancelamento;
- comunicar estados e atrasos por notificações internas;
- apresentar indicadores administrativos e catálogo público;
- verificar a implementação por testes, benchmark e auditoria de acessibilidade.

### 1.3 Escopo

A versão entregue cobre cadastro, login, logout, consulta de perfil, vitrine pública, catálogo, CRUD administrativo de categorias e itens, filtros, paginação, disponibilidade, linha do tempo, fluxo de trabalho do empréstimo, histórico, atraso, notificações, painel e código QR. As regras de negócio estão consolidadas em `docs/02-requisitos.md`; o contrato HTTP, em `docs/03-api.md`.

Ficam deliberadamente fora do escopo: pagamento ou multa, envio de e-mail ou notificações push, envio de arquivos, aplicativo nativo, integração com patrimônio institucional, reserva de salas, renovação de prazo e auditoria completa. O corte mantém a solução focada no fluxo central e demonstra decisões de prioridade justificadas.

## 2 FUNDAMENTAÇÃO TEÓRICA

### 2.1 Requisitos, qualidade e rastreabilidade

A engenharia de software exige que requisitos funcionais e não funcionais sejam formulados de modo observável e rastreável (SOMMERVILLE, 2019). No EmprestaLab, as regras de negócio foram numeradas de RN01 a RN13, os requisitos funcionais de RF01 a RF20 e os não funcionais de RNF01 a RNF10. Cada regra possui ponto de implementação e evidência de verificação.

[quadro: Síntese dos requisitos, implementação e verificação | 14,36,50]
| Classe | Quantidade | Exemplo | Evidência |
|---|---:|---|---|
| Regras de negócio | 13 | RN04: reserva somente com unidade livre | CT-04, CT-05 e CT-06 |
| Requisitos funcionais | 20 | RF14: painel com indicadores e atrasos | CT do painel e verificação manual |
| Requisitos não funcionais | 10 | RNF01: p95 menor que 500 ms | benchmark automatizado |

A rastreabilidade não se limita ao código. A matriz `docs/05-matriz-de-testes.md` relaciona casos de teste, verificações manuais, benchmark e contraste. Esse procedimento reduz o risco de uma funcionalidade existir sem evidência ou de um teste orientar uma implementação divergente dos requisitos.

### 2.2 Modelagem relacional

O modelo conceitual representa entidades, atributos, relacionamentos e cardinalidades. A tradução para o modelo relacional utiliza chaves artificiais, chaves estrangeiras e restrições, conforme Elmasri e Navathe (2011), e recursos de integridade e indexação do PostgreSQL (POSTGRESQL GLOBAL DEVELOPMENT GROUP, 2026). O EmprestaLab possui quatro entidades centrais: `usuarios`, `categorias`, `itens` e `emprestimos`; a entidade `notificacoes` registra avisos vinculados ao usuário e, opcionalmente, ao empréstimo.

A distinção entre dado de origem e dado derivado é central ao projeto. `data_inicio_prevista`, `data_retirada` e `data_devolucao` são fatos persistidos. Atraso e dias restantes são calculados pela visão `vw_emprestimos`, pois dependem de `CURRENT_DATE`; armazená-los exigiria atualização periódica e permitiria inconsistência. Da mesma forma, `disponiveis_agora` é obtido por consulta, e não gravado no item.

### 2.3 Arquitetura web em camadas

O padrão arquitetural adotado é o monólito em camadas, adequado ao tamanho do sistema e à necessidade de manter responsabilidades explícitas. A dependência segue a direção rotas → controladores → serviços → repositórios → PostgreSQL. As rotas descrevem URLs e middlewares; os controladores adaptam requisição e resposta; os serviços concentram regras; os repositórios isolam o SQL; o banco garante a integridade estrutural.

Essa separação permite que uma regra seja testada sem depender da interface e que o controlador permaneça pequeno. O middleware de erros transforma `ErroHttp` em resposta JSON padronizada, distingue JSON malformado e violações de restrições do PostgreSQL e evita expor detalhes internos da pilha em erros de infraestrutura.

### 2.4 Segurança, usabilidade, acessibilidade e proteção de dados

A autenticação utiliza senha com hash bcrypt e sessão no servidor. O cookie contém apenas identificador, possui `httpOnly` e `SameSite=Lax`, e tem duração de oito horas. De acordo com as recomendações da OWASP (OWASP FOUNDATION, 2026), a senha deve ser armazenada com algoritmo de derivação com sal e custo ajustável; a implementação utiliza bcrypt com custo 10. O middleware de autorização protege as rotas administrativas mesmo que a interface esconda os controles correspondentes.

As mensagens de erro indicam causa e ação esperada, princípio alinhado às heurísticas de prevenção e recuperação de erros de Nielsen (1994). A interface usa HTML semântico, campos rotulados, navegação por teclado e contraste verificado. O WCAG 2.1 AA estabelece razão de contraste mínima de 4,5:1 para texto comum (W3C, 2023).

A vitrine pública aplica minimização de dados. A consulta pública seleciona somente identificação e características do item, sem nome de aluno, CPF, datas de empréstimo ou histórico. Essa prática busca atender ao princípio da necessidade descrito no art. 6º, III, da Lei nº 13.709/2018 (BRASIL, 2018).

## 3 METODOLOGIA

### 3.1 Processo de desenvolvimento

O projeto seguiu fases encadeadas de descoberta, requisitos, modelagem, arquitetura, implementação, qualidade e entrega. A descoberta registrava problema, atores, alternativas e escopo. A fase de requisitos produziu RN, RF, RNF, casos de uso, histórias e critérios de aceite. A modelagem definiu DER e esquema PostgreSQL. A fase de arquitetura registrou ADRs para decisão de data prevista, sessão persistida, páginas separadas, separação de camadas, fuso horário, modularização da interface web e isolamento do banco de testes.

A implementação ocorreu em incrementos e commits, com banco, autenticação, catálogo, fluxo de empréstimo, notificações, administração, painel e interface web em etapas verificáveis. O histórico Git registra a evolução, e não apenas um grande envio final.

### 3.2 Ambiente experimental

[quadro: Ambiente utilizado na implementação e verificação | 30,70]
| Recurso | Versão ou configuração |
|---|---|
| Sistema operacional | Linux x86_64, kernel 7.2.6 |
| Node.js | v24.21.0; requisito do projeto: versão 20 ou superior |
| PostgreSQL | 16.15; banco relacional com fuso `America/Manaus` |
| Servidor | Express 4.21.2 e driver `pg` |
| Interface web | HTML5, CSS3 e JavaScript ES6, sem framework |
| Testes | `node:test`, `supertest` e PostgreSQL temporário |
| Medição | `performance.now()` e Fetch API nativa do Node.js |

O repositório inclui `db/schema.sql`, `db/seed.sql`, `.env.example` e comandos de inicialização. O arquivo `.env` é ignorado pelo Git para impedir publicação de credenciais.

### 3.3 Estratégia de testes

A suíte compreende 24 testes de integração, executados com `--test-concurrency=1`. Cada arquivo de teste prepara um banco PostgreSQL temporário, aplica o esquema e os dados iniciais de seed, executa operações HTTP por `supertest` e remove o banco ao final. Antes de qualquer `TRUNCATE`, o helper consulta `current_database()` e recusa a operação se o nome não contiver `test`.

[quadro: Distribuição dos testes automatizados por tema de verificação | 36,64]
| Tema | Casos | Resultado |
|---|---:|---|
| Autenticação, unicidade e CPF | CT-01, CT-01b, CT-01c e CT-02 | 4 aprovados |
| Autorização e sessão | CT-03, CT-03b e CT-03c | 3 aprovados |
| Disponibilidade e sobreposição | CT-04, CT-05 e CT-06 | 3 aprovados |
| Prazo, atraso, exclusão lógica e duplicidade | CT-07 a CT-10 e RN10 | 5 aprovados |
| Ciclo do empréstimo | CT-11 a CT-15 | 5 aprovados |
| Vitrine, painel e código QR | VP-01, VP-02, PA-01 e QR-01 | 4 aprovados |
| Total | 24 | 24 aprovados, 0 falhas |

Os testes cobrem o comportamento observável pela API e a persistência no banco. Casos de interface são complementados por inspeção manual no navegador, registrada na matriz de testes.

### 3.4 Metodologia do benchmark

O script `tools/benchmark.mjs` cria um banco temporário, popula 500 itens em cinco categorias e cinco localizações e compromete uma unidade de cada um de 100 itens para exercitar os filtros de disponibilidade. São 50 combinações de categoria, localização e disponibilidade. Após 20 aquecimentos, o script mede 200 requisições HTTP e calcula p50, p95 e p99 pelo posto mais próximo.

A medição inclui o tempo total da requisição e o consumo da resposta. O banco de demonstração nunca é utilizado. A comparação com a meta p95 < 500 ms é automática. A evidência é local e não inclui rede, balanceamento, nuvens ou tráfego concorrente; portanto, não é apresentada como medição de produção.

### 3.5 Verificação de acessibilidade

O utilitário `tools/contraste.mjs` calcula a razão de contraste dos pares de cor utilizados na interface. A auditoria final aprovou 17 de 17 pares, com razão mínima igual ou superior a 4,5:1. A verificação manual cobre rótulos, foco, fluxo principal por teclado, responsividade e console do navegador.

## 4 MODELAGEM E ARQUITETURA

### 4.1 Atores e casos de uso

O sistema reconhece visitante, aluno e administrador. O visitante consulta somente a vitrine pública. O aluno consulta o catálogo, solicita, acompanha, cancela e recebe avisos. O administrador gerencia categorias e itens, conduz a fila de empréstimos e consulta o painel.

Os três casos de uso centrais são: UC01 — solicitar empréstimo; UC02 — aprovar ou recusar solicitação; UC03 — registrar retirada e devolução. A descrição completa, com pré-condições, fluxos alternativos e pós-condições, está em `docs/02-requisitos.md`.

### 4.2 Diagrama entidade-relacionamento

O DER representa quatro entidades centrais. Um usuário possui vários empréstimos; um item pertence a uma categoria e participa de vários empréstimos; o administrador que aprova é ligado ao empréstimo por outro relacionamento 1:N.

[figura: Diagrama entidade-relacionamento do EmprestaLab](img/der.png)

### 4.3 Modelo relacional PostgreSQL

O esquema implementado contém cinco tabelas, uma visão (`view`) e índices para as consultas de item, usuário e status.

[quadro: Principais entidades e restrições de integridade | 18,30,52]
| Tabela | Chave primária | Integridade relevante |
|---|---|---|
| `usuarios` | `id` | CPF único (11 dígitos, dígito verificador validado); perfil `ALUNO` ou `ADMIN`; nome mínimo |
| `categorias` | `id` | nome único |
| `itens` | `id` | categoria estrangeira com `ON DELETE RESTRICT`; quantidade não negativa |
| `emprestimos` | `id` | chaves estrangeiras de usuário, item e aprovador; status e datas validados |
| `notificacoes` | `id` | usuário obrigatório; empréstimo opcional; tipo restrito |

[figura: Modelo relacional do EmprestaLab para PostgreSQL](img/modelo-relacional.png)

A coluna `ativo` em `itens` realiza exclusão lógica. O `ON DELETE RESTRICT` impede remover categorias ou itens vinculados ao histórico. A tabela `notificacoes` usa cascata porque um aviso perde sentido se o usuário ou o empréstimo de referência for removido.

### 4.4 Regras de negócio e máquina de estados

[quadro: Regras de negócio implementadas no servidor | 12,42,46]
| Código | Regra | Garantia principal |
|---|---|---|
| RN01 | CPF único | `UNIQUE` e tratamento de conflito |
| RN02 | Senha em hash | bcrypt com custo 10 |
| RN03 | Ações administrativas | middleware `exigirAdmin` |
| RN04 | Unidade livre no período | cálculo e revalidação da disponibilidade |
| RN05 | Prazo padrão de sete dias | data prevista derivada do início da reserva |
| RN06 | Bloqueio por atraso | consulta de pendências do usuário |
| RN07 | Estado na devolução | registro de data, estado e observação |
| RN08 | Histórico preservado | exclusão lógica de item |
| RN09 | Item zerado visível | catálogo mantém item; solicitação é bloqueada |
| RN10 | Data no passado | validação com resposta 422 |
| RN11 | Duplicidade de pedido vivo | consulta por usuário e item |
| RN12 | Motivo de recusa | mínimo de cinco caracteres |
| RN13 | Ocorrência na devolução | observação obrigatória fora do estado `BOM` |

O fluxo principal segue a máquina de estados `SOLICITADO → APROVADO → RETIRADO → DEVOLVIDO`. A recusa só parte de `SOLICITADO`; o cancelamento parte de `SOLICITADO` ou `APROVADO`. Uma transição inválida devolve 409 com status atual e estado esperado.

### 4.5 Arquitetura da aplicação

[figura: Arquitetura em camadas do EmprestaLab](img/arquitetura.png)

A comunicação cliente-servidor usa JSON, exceto a etiqueta QR, que retorna PNG. O Express (OPENJS FOUNDATION, 2026) monta middlewares e rotas, o pool `pg` gerencia conexões e `connect-pg-simple` persiste a sessão. A interface web manipula o DOM e consome a API por `fetch`.

[quadro: Responsabilidade de cada camada da arquitetura | 22,78]
| Camada | Responsabilidade | Exemplo de arquivo |
|---|---|---|
| Rotas | URL, método, ordem e middleware de acesso | `src/routes/emprestimos.rotas.js` |
| Controladores | tradução HTTP e formatação da resposta | `src/controllers/emprestimos.controlador.js` |
| Serviços | validação e regras de negócio | `src/services/emprestimos.transicoes.servico.js` |
| Repositórios | SQL parametrizado e mapeamento de resultados | `src/repositories/emprestimos.repositorio.js` |
| Banco de dados | integridade, persistência e índices | `db/schema.sql` |
| Interface web | DOM, eventos, Fetch API e apresentação | `public/js/item-timeline.js` |

### 4.6 Cálculo da disponibilidade

Para um item com quantidade `Q`, o período solicitado é `[inicio, fim)`. Uma reserva aprovada ou retirada ocupa `[x, y)`, onde `x = COALESCE(data_retirada, data_inicio_prevista)` e `y = data_prevista`. A sobreposição usa comparações estritas: `x < fim AND y > inicio`.

O uso de intervalos semiabertos permite que uma devolução no dia 10 e uma nova retirada no dia 10 não sejam consideradas conflito. A aprovação revalida o cálculo, pois outra solicitação pode ter sido decidida entre o pedido e a aprovação. A consulta de próxima data livre usa `generate_series` no PostgreSQL, evitando até 91 idas e voltas da aplicação ao banco.

### 4.7 Mapa da API

A API está sob o prefixo `/api`. A tabela completa, com corpos de requisição e exemplos, está em `docs/03-api.md`.

[quadro: Mapa das rotas da API implementadas em Express | 12,22,20,46]
| Método | Rota | Acesso | Finalidade |
|---|---|---|---|
| GET | `/api` | público | Identificação e versão da API |
| POST | `/api/auth/cadastro` | público | Criar aluno e iniciar sessão |
| POST | `/api/auth/login` | público | Autenticar |
| POST | `/api/auth/logout` | autenticado | Encerrar sessão |
| GET | `/api/auth/eu` | autenticado | Consultar perfil da sessão |
| GET | `/api/categorias` | autenticado | Listar categorias |
| POST | `/api/categorias` | administrador | Criar categoria |
| PUT | `/api/categorias/:id` | administrador | Alterar categoria |
| DELETE | `/api/categorias/:id` | administrador | Remover categoria sem vínculos |
| GET | `/api/itens` | autenticado | Buscar e filtrar catálogo |
| GET | `/api/itens/localizacoes` | autenticado | Listar localizações |
| GET | `/api/itens/:id` | autenticado | Detalhar item e períodos |
| GET | `/api/itens/:id/disponibilidade` | autenticado | Consultar período e próxima data |
| GET | `/api/itens/:id/qrcode` | administrador | Gerar PNG QR do item |
| POST | `/api/itens` | administrador | Criar item |
| PUT | `/api/itens/:id` | administrador | Alterar item |
| DELETE | `/api/itens/:id` | administrador | Desativar item |
| POST | `/api/emprestimos` | autenticado | Solicitar empréstimo |
| GET | `/api/emprestimos/meus` | autenticado | Consultar histórico próprio |
| GET | `/api/emprestimos` | administrador | Consultar fila paginada |
| PATCH | `/api/emprestimos/:id/aprovar` | administrador | Aprovar solicitação |
| PATCH | `/api/emprestimos/:id/recusar` | administrador | Recusar com motivo |
| PATCH | `/api/emprestimos/:id/retirar` | administrador | Registrar retirada |
| PATCH | `/api/emprestimos/:id/devolver` | administrador | Registrar devolução |
| PATCH | `/api/emprestimos/:id/cancelar` | dono ou admin | Cancelar pedido |
| GET | `/api/notificacoes` | autenticado | Listar avisos e contador |
| PATCH | `/api/notificacoes/:id/lida` | dono | Marcar aviso lido |
| PATCH | `/api/notificacoes/lidas` | autenticado | Marcar todos lidos |
| GET | `/api/publico/itens` | público | Consultar vitrine pública |
| GET | `/api/publico/categorias` | público | Consultar categorias públicas |
| GET | `/api/painel/resumo` | administrador | Obter indicadores em uma requisição |

### 4.8 Segurança e minimização

A autenticação é aplicada no servidor por `exigirLogin`; as operações administrativas acrescentam `exigirAdmin`. O teste CT-03 percorre 13 rotas exclusivas de administrador e confirma 403 para aluno. A interface web apenas adapta a apresentação ao perfil, mas não é fronteira de segurança.

As consultas usam parâmetros `$1`, `$2` etc., inclusive quando filtros são opcionais. O corpo JSON tem limite de 100 kB. Senhas nunca entram na sessão ou na resposta. A vitrine utiliza repositório próprio, com colunas selecionadas explicitamente, para impedir que uma expansão futura exponha acidentalmente dados pessoais.

## 5 IMPLEMENTAÇÃO

### 5.1 Estrutura do código

A raiz contém configuração, banco, documentação, interface pública, scripts, servidor, testes e ferramentas. O código do servidor está em `src/`; o código da interface web, em `public/`.

[quadro: Principais diretórios e suas funções | 22,78]
| Diretório | Função |
|---|---|
| `db/` | `schema.sql`, `seed.sql` e modelo persistente |
| `src/config/` | ambiente, pool de conexões e sessão |
| `src/routes/` | mapa HTTP e middlewares por domínio |
| `src/controllers/` | adaptação entre HTTP e serviços |
| `src/services/` | validação e regras de negócio |
| `src/repositories/` | acesso parametrizado ao PostgreSQL |
| `src/middlewares/` | autenticação, autorização e tratamento de erros |
| `src/utils/` | erros HTTP, validação e paginação |
| `public/` | HTML, CSS e JavaScript do navegador |
| `tests/` | testes de integração e helpers |
| `tools/` | benchmark, contraste, ABNT e diagramas |
| `docs/` | requisitos, API, ADRs, matriz, relatório e roteiro |

### 5.2 Banco de dados e SQL

O `schema.sql` declara tabelas, restrições, índices e a visão `vw_emprestimos`. Os dados de seed são idempotentes e usam `CURRENT_DATE`, o que mantém os exemplos coerentes na data da apresentação. O conjunto inclui 4 usuários, 17 itens, 6 categorias, 6 empréstimos e 3 notificações, cobrindo pendência, uso, atraso e devolução.

A listagem do catálogo usa uma CTE e `count(*) OVER()` para obter o total e a página na mesma consulta. O filtro opcional usa `($n IS NULL OR condição)`, sem concatenação de valores. A alteração do empréstimo e a criação da notificação relacionada são operações separadas e sequenciais; esta versão não usa uma transação que englobe ambas.

### 5.3 Servidor e middlewares

O `src/app.js` desativa o cabeçalho `X-Powered-By`, limita o JSON, inicializa a sessão, serve arquivos estáticos, monta `/api` e encerra com middlewares de 404 e erro. HTML, CSS e JavaScript usam `Cache-Control: no-store`, evitando que a demonstração execute uma versão antiga.

Os controladores são finos e não contêm regra. Os serviços chamam repositórios e lançam `ErroHttp` com status e detalhes estruturados. O tratador final distingue erros funcionais de falhas de infraestrutura e traduz códigos PostgreSQL de unicidade, chave estrangeira e `CHECK` para respostas 409 ou 400.

A autorização é reutilizável e declarativa. Em `emprestimos.rotas.js`, por exemplo, `GET /meus` exige apenas login, enquanto aprovação, recusa, retirada e devolução exigem administrador. Cancelamento permite o dono ou administrador e a verificação de propriedade é feita no serviço.

### 5.4 Interface web sem framework

Cada fluxo possui uma página HTML: vitrine, login, catálogo, detalhe, meus empréstimos, administração e painel. O JavaScript usa eventos, DOM, `fetch` e renderização manual. O `comum.js` concentra cliente HTTP, mensagens e formatação; `navegacao.js`, cabeçalho e sessão; `notificacoes.js`, sino e consulta periódica; os módulos `admin-*` separam diálogo, fila e itens; `item-timeline.js` trata a linha do tempo.

O sistema de design usa cores institucionais UFAM, tipografia legível, cartões, formulários, tabelas e estados. O CSS foi separado por responsabilidade. Para a demonstração, scripts e folhas usam a versão `1.0.0` na URL e, adicionalmente, o servidor envia `no-store`; a combinação elimina a ocorrência de JavaScript antigo já observada no navegador.

A vitrine é pública; a navegação muda conforme a sessão. O sino busca notificações a cada 30 segundos e permite marcar uma ou todas como lidas. O painel requer administrador e exibe seis indicadores, classificações de uso, distribuição por localização e lista de atrasos. O código QR aparece somente no perfil administrativo e aponta para a página do item.

### 5.5 Autenticação e sessão

No cadastro, o serviço normaliza o CPF (remove pontos e traço), confere o dígito verificador pelo algoritmo módulo 11, valida nome e senha, gera hash bcrypt e grava o usuário. A restrição `UNIQUE` é a garantia final contra duplicidade. No login, o CPF é consultado e a senha é comparada com `compare` do bcrypt. O controlador e o serviço definem a sessão com `id`, `nome`, `cpf` e `perfil`.

`connect-pg-simple` grava as sessões na tabela `sessoes`. Com `rolling: true`, a duração é renovada a cada atividade; com `saveUninitialized: false`, sessões anônimas não são persistidas. O logout destrói o registro e limpa o cookie.

### 5.6 Disponibilidade e transições

O serviço de disponibilidade centraliza o cálculo RN04. O serviço de solicitação valida, em ordem, identificador, data, existência e estado do item, atraso do usuário, duplicidade e disponibilidade. Após a criação, notifica os administradores.

O serviço de transições mantém um dicionário explícito de ações e estados aceitos. Aprovação revalida a RN04; recusa exige motivo; retirada grava a data efetiva; devolução grava data, estado e ocorrência; cancelamento verifica propriedade. Essa separação reduziu o arquivo principal de empréstimos sem alterar o comportamento.

### 5.7 Notificações, painel e vitrine

As notificações são internas ao banco. A criação para todos os administradores ocorre em uma única instrução `INSERT ... SELECT`. O aviso de atraso é idempotente: a consulta busca apenas empréstimos vencidos sem aviso `ATRASO`, impedindo duplicidade quando a página é aberta repetidamente.

O painel executa quatro consultas em paralelo e devolve uma resposta composta, reduzindo idas e voltas ao servidor e evitando quatro requisições separadas no navegador. Os totais são calculados no banco a partir de status, datas e visão (`view`) de empréstimos.

A vitrine pública usa repositório separado e não acessa a visão (`view`) que contém nome do aluno. O filtro público aceita busca, categoria, localização e paginação. Os testes verificam ausência de `usuario_nome` e `email` nos itens retornados.

### 5.8 Versionamento e documentação

O Git registra commits incrementais por responsabilidade, incluindo banco, autenticação, catálogo, fluxo de empréstimo, interface, testes e benchmark. O README reúne instalação, estrutura, scripts, contas de demonstração, rotas e verificações. A documentação de arquitetura preserva as decisões em ADRs com contexto, alternativas e consequências.

## 6 AVALIAÇÃO E RESULTADOS

### 6.1 Resultado funcional

O fluxo principal foi validado em três perspectivas: regras de negócio por testes de integração, interface por navegação real e persistência por consulta ao PostgreSQL. O aluno encontra um item, informa a data prevista, recebe confirmação, acompanha a mudança de status e vê a devolução registrada. O administrador cria e desativa itens, filtra a fila, aprova, recusa, registra retirada e devolução. O painel apresenta os totais esperados. O perfil aluno recebe 403 nas 13 rotas administrativas testadas.

A demonstração com os dados de seed mostrou 17 itens, 6 categorias e 6 empréstimos. O painel exibiu 6 indicadores, 5 itens na classificação de uso, 2 localizações e 1 empréstimo atrasado. A inspeção do console nas sete páginas não encontrou erro JavaScript.

### 6.2 Testes automatizados

[quadro: Resultado consolidado da suíte automatizada | 18,38,44]
| Indicador | Resultado |
|---|---:|
| Casos executados | 22 |
| Casos aprovados | 22 |
| Falhas | 0 |
| Casos ignorados | 0 |
| Banco de demonstração alterado | Não |

A cobertura automatizada confirmou: unicidade de CPF; hash bcrypt; autenticação e autorização; treze rotas administrativas; intervalos encostados; próxima data livre; revalidação na aprovação; prazo de sete dias; atraso; exclusão lógica; duplicidade; data no passado; retirada e devolução; motivo de recusa; ocorrência de avaria; cancelamento próprio; item sem unidades; minimização da vitrine; painel e código QR.

### 6.3 Desempenho — RNF01

[quadro: Resultado do benchmark local de GET /api/itens | 40,60]
| Métrica | Resultado | Meta |
|---|---:|---:|
| p50 | 2,36 ms | — |
| p95 | 3,39 ms | menor que 500 ms |
| p99 | 4,05 ms | — |
| Requisições medidas | 200 | 200 planejadas |
| Erros | 0 | 0 |

A meta de 500 ms era 147,49 vezes superior ao p95 medido. Essa razão serve apenas para descrever a execução local; não é uma previsão de desempenho em produção. O relatório completo, incluindo ambiente e metodologia, está em `docs/benchmark-rnf01.md`.

### 6.4 Acessibilidade

O verificador de contraste aprovou 17 de 17 pares com razão mínima de 4,5:1, limite do WCAG 2.1 AA para texto comum. A auditoria também confirmou rótulos semânticos, navegação principal por teclado, ausência de rolagem horizontal nas larguras verificadas e console sem erros. A auditoria automatizada de contraste não substitui avaliação manual completa; por isso as duas evidências são registradas separadamente.

### 6.5 Rastreabilidade resumida

[quadro: Rastreabilidade entre requisitos e verificação | 12,28,60]
| Requisito | Implementação principal | Verificação |
|---|---|---|
| RF01–RF03 | `usuarios.servico.js`, sessão e rotas de autenticação | CT-01, CT-02 e CT-03b |
| RF04–RF06 | repositórios de categorias e itens, filtros | CT-03c, CT-09, CT-15 e interface |
| RF07 | `emprestimos.disponibilidade.servico.js` | CT-04, CT-05 e CT-06 |
| RF08–RF13 | serviços de solicitação e transição | CT-07 a CT-14 e RN10 |
| RF14 | `painel.repositorio.js` e `painel.html` | PA-01 e verificação manual |
| RF15 | bloqueio por atraso | CT-08 |
| RF16 | `item-timeline.js` | verificação manual |
| RF17 | rota QR administrativa | QR-01 e QR-02 |
| RF18 | `notificacoes.servico.js` e consulta periódica | CT-11 e verificação manual |
| RF19 | repositório público separado | VP-01 e VP-02 |
| RF20 | `utils/paginacao.js` | CT e inspeção da interface |

## 7 DISCUSSÃO, LIMITAÇÕES E TRABALHO FUTURO

### 7.1 Limitações

O benchmark é local e mede uma aplicação em processo único, com PostgreSQL na mesma máquina. Ele não representa latência de rede, balanceamento, escala de dados, comportamento sob carga concorrente ou implantação em nuvem. A meta de p95 foi verificada para o cenário declarado, e não extrapolada.

A disponibilidade é revalidada antes da aprovação, mas a operação de aprovação não utiliza transação serializável com bloqueio de linha. Duas decisões simultâneas podem, em princípio, passar pela revalidação antes da atualização. Uma evolução segura deve bloquear o item ou adotar transação serializável na aprovação e incluir teste de concorrência.

A alteração do estado do empréstimo e a criação da notificação relacionada também não compartilham uma transação. Se a notificação falhar depois da alteração, o estado será salvo, mas o aviso interno não será criado. Uma evolução deve encapsular ambas as operações em uma transação e prever testes para esse cenário de falha.

A sessão é protegida por `httpOnly`, `SameSite=Lax` e duração, mas a aplicação de demonstração não configura HTTPS nem token CSRF. Em implantação real, deve usar proxy TLS, rotação do segredo, política de cabeçalhos de segurança, proteção contra força bruta e monitoramento. As notificações usam consulta periódica de 30 segundos, uma solução simples e observável, mas não entregam push em tempo real.

Cada empréstimo referencia um único item. Itens múltiplos, renovação de prazo, e-mail, integração patrimonial, envio de documentos e auditoria completa permanecem fora do escopo. Essas limitações são consequência do escopo controlado e podem ser tratadas em uma versão futura sem alterar os conceitos centrais.

### 7.2 Avaliação do processo

A sequência de requisitos e ADRs reduziu retrabalho. Por exemplo, o ADR-001 separou reserva e retirada efetiva; isso permitiu calcular a RN04 sem sobrescrever a data real. A modularização do JavaScript diminuiu arquivos grandes e eliminou colisões de variáveis globais. O banco temporário evitou que testes e benchmark contaminassem os dados de demonstração.

A suíte cobre as regras centrais, mas não substitui toda verificação de interface. A manutenção futura deve incorporar testes de ponta a ponta no navegador para os sete fluxos e análise de segurança independente. O repositório local contém commits e documentação; a publicação no GitHub depende de acesso à conta do autor ou de um token com permissão de escrita.

## 8 CONCLUSÃO

O EmprestaLab transforma uma necessidade concreta de visibilidade e controle em um sistema web funcional. O resultado atende à busca, ao cálculo de disponibilidade, ao fluxo operacional do empréstimo, à preservação do histórico, à identificação de atrasos, à gestão administrativa, à vitrine pública e às notificações internas. A arquitetura adotada separa a tradução HTTP das regras de negócio e isola o SQL em repositórios parametrizados. O modelo relacional representa usuários, categorias, itens, empréstimos e notificações, e deriva variáveis como atraso e disponibilidade atual, em vez de armazenar dados inconsistentes.

A verificação demonstrou 24 testes de integração aprovados, p95 local de 3,39 ms diante da meta de 500 ms e aprovação de 17 de 17 pares de contraste. Esses resultados sustentam os objetivos funcionais e não funcionais declarados para a versão entregue, enquanto as limitações explícitas impedem que a medição local seja interpretada como garantia de produção. O projeto atende, assim, aos requisitos acadêmicos da disciplina e oferece uma base coerente para evolução futura em segurança, concorrência, comunicação em tempo real e integração institucional.

## REFERÊNCIAS

BRASIL. Lei nº 13.709, de 14 de agosto de 2018. Lei Geral de Proteção de Dados Pessoais. Brasília, DF: Presidência da República. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm. Acesso em: 21 nov. 2026.

ELMASRI, R.; NAVATHE, S. B. Sistemas de banco de dados. 6. ed. São Paulo: Pearson Addison Wesley, 2011.

NIELSEN, J. Usability engineering. San Francisco: Morgan Kaufmann, 1994.

OPENJS FOUNDATION. Express: Node.js web application framework. 2026. Documentação da versão 4. Disponível em: https://expressjs.com/. Acesso em: 21 nov. 2026.

OWASP FOUNDATION. Password Storage Cheat Sheet. 2026. Disponível em: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html. Acesso em: 21 nov. 2026.

OWASP FOUNDATION. Session Management Cheat Sheet. 2026. Disponível em: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html. Acesso em: 21 nov. 2026.

POSTGRESQL GLOBAL DEVELOPMENT GROUP. PostgreSQL 16 documentation. 2026. Disponível em: https://www.postgresql.org/docs/16/. Acesso em: 21 nov. 2026.

SOMMERVILLE, I. Engenharia de software. 10. ed. São Paulo: Pearson, 2019.

WORLD WIDE WEB CONSORTIUM. Web Content Accessibility Guidelines (WCAG) 2.1. W3C Recommendation. 2023. Disponível em: https://www.w3.org/TR/WCAG21/. Acesso em: 21 nov. 2026.

## APÊNDICE A — MAPA CONSOLIDADO DE ROTAS

O mapa completo, com corpos de requisição e exemplos de resposta, está em `docs/03-api.md`. O quadro a seguir consolida as 31 rotas implementadas.

[quadro: Mapa consolidado das rotas da API | 12,22,20,46]
| Método | URL | Entrada principal | Resposta principal |
|---|---|---|---|
| GET | `/api` | — | 200, identificação e versão da API |
| POST | `/api/auth/cadastro` | `nome`, `email`, `senha` | 201, usuário e cookie |
| POST | `/api/auth/login` | `email`, `senha` | 200, usuário e cookie |
| POST | `/api/auth/logout` | — | 204 |
| GET | `/api/auth/eu` | — | 200, usuário da sessão |
| GET | `/api/categorias` | — | 200, lista |
| POST | `/api/categorias` | `nome`, `descricao` | 201, categoria |
| PUT | `/api/categorias/:id` | `nome`, `descricao` | 200, categoria |
| DELETE | `/api/categorias/:id` | — | 204 |
| GET | `/api/itens` | consulta de filtros | 200, itens e paginação |
| GET | `/api/itens/localizacoes` | — | 200, localizações |
| GET | `/api/itens/:id` | — | 200, item e períodos |
| GET | `/api/itens/:id/disponibilidade` | `inicio`, `fim` | 200, disponibilidade |
| GET | `/api/itens/:id/qrcode` | — | 200, PNG 300×300 |
| POST | `/api/itens` | campos do item | 201, item |
| PUT | `/api/itens/:id` | campos do item | 200, item |
| DELETE | `/api/itens/:id` | — | 204 |
| POST | `/api/emprestimos` | `item_id`, `data_inicio_prevista` | 201, empréstimo |
| GET | `/api/emprestimos/meus` | — | 200, histórico |
| GET | `/api/emprestimos` | `status`, paginação | 200, fila e paginação |
| PATCH | `/api/emprestimos/:id/aprovar` | — | 200, empréstimo aprovado |
| PATCH | `/api/emprestimos/:id/recusar` | `motivo` | 200, empréstimo recusado |
| PATCH | `/api/emprestimos/:id/retirar` | — | 200, empréstimo retirado |
| PATCH | `/api/emprestimos/:id/devolver` | `estado`, `observacao` | 200, empréstimo devolvido |
| PATCH | `/api/emprestimos/:id/cancelar` | — | 200, empréstimo cancelado |
| GET | `/api/notificacoes` | — | 200, avisos e não lidas |
| PATCH | `/api/notificacoes/:id/lida` | — | 200, aviso atualizado |
| PATCH | `/api/notificacoes/lidas` | — | 200, contador atualizado |
| GET | `/api/publico/itens` | filtros públicos | 200, itens e paginação |
| GET | `/api/publico/categorias` | — | 200, categorias |
| GET | `/api/painel/resumo` | — | 200, resumo composto |

## APÊNDICE B — CASOS DE USO E REGRAS CRÍTICAS

[quadro: Casos de uso críticos e evidência de aceite | 14,40,46]
| Caso | Resultado esperado | Evidência |
|---|---|---|
| UC01 — solicitar | Criar `SOLICITADO`, registrar o período solicitado e notificar administrador | CT-07, CT-08, CT-10 e RN10 |
| UC02 — aprovar | Revalidar RN04, mudar para `APROVADO` e notificar aluno | CT-04, CT-06 e CT-07 |
| UC03 — devolver | Registrar data, estado, ocorrência e notificar aluno | CT-11 e CT-13 |
| RF11 — cancelar | Permitir apenas o dono ou administrador antes da retirada | CT-14 |
| RN09 — item zerado | Manter visível e impedir solicitação | CT-15 |
| RF19 — vitrine | Não retornar dados de usuários | VP-01 e VP-02 |
| RF17 — QR | Permitir PNG somente a administrador | QR-01 |

A rastreabilidade completa dos RF, RN e RNF está em `docs/02-requisitos.md`; a evidência de execução está em `docs/05-matriz-de-testes.md`.
