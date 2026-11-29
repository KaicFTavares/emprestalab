# 04 — Decisões de arquitetura (ADRs)

Cada registro segue o formato: contexto, decisão, alternativas, consequências.

## ADR-001 — Adicionar `data_inicio_prevista` ao modelo de empréstimos

**Data:** 20/11/2026
**Status:** aceito

**Contexto.** O modelo relacional da proposta tinha `data_retirada` e `data_prevista`.
Ao implementar a RN04 (disponibilidade por período), ficou claro o problema: uma
solicitação aprovada ainda não tem `data_retirada` — a retirada só acontece no dia
combinado. Sem saber quando o item foi reservado, a consulta de sobreposição de períodos
não consegue decidir se aquela unidade está comprometida.

**Decisão.** Separar dois conceitos que estavam no mesmo campo:

- `data_inicio_prevista` (DATE, NOT NULL): dia combinado para a retirada, informado pelo aluno;
- `data_retirada` (DATE, NULL): dia em que a retirada aconteceu de fato.

A disponibilidade usa `COALESCE(data_retirada, data_inicio_prevista)` como início do
período ocupado. O fim continua sendo `data_prevista`.

**Alternativas descartadas.**

1. *Usar `data_solicitacao` como início.* Errado: um aluno pode solicitar hoje para retirar
   na semana que vem, e o item não fica preso nesse intervalo intermediário.
2. *Sobrescrever `data_retirada` na aprovação.* Perde a informação de quando a retirada
   ocorreu de fato, necessária para calcular atraso e histórico.

**Consequências.** Uma coluna a mais, a restrição `data_retirada >= data_solicitacao`
e um `COALESCE` na consulta. A restrição compara a retirada efetiva com a data do
pedido, e não com a data prevista, porque o item pode ser retirado antes do dia
combinado. Em troca, a regra central do domínio funciona nos três estados que
importam: solicitado, aprovado e retirado.

---

## ADR-002 — Sessões armazenadas no PostgreSQL

**Data:** 20/11/2026
**Status:** aceito

**Contexto.** `express-session` usa memória por padrão (`MemoryStore`), que perde todas as
sessões quando o processo reinicia e vaza memória em uso prolongado. A demonstração no
laboratório envolve reiniciar o servidor, trocar de usuário e abrir várias abas.

**Decisão.** Usar `connect-pg-simple`, que grava as sessões na tabela `sessoes` do próprio
banco da aplicação.

**Alternativas descartadas.** JWT: exigiria decidir revogação, armazenamento no cliente e
renovação — mais conceitos para defender, sem ganho em um sistema de um único servidor.

**Consequências.** A sessão sobrevive a reinício; a tabela `sessoes` é criada
automaticamente na primeira execução; a demo fica estável.

---

## ADR-003 — Páginas separadas em vez de SPA

**Data:** 20/11/2026
**Status:** aceito

**Contexto.** A rubrica exige manipulação de DOM e integração com Fetch API. O sistema tem
sete fluxos distintos, com públicos diferentes.

**Decisão.** Uma página HTML por fluxo (`login`, `catalogo`, `item`, `meus-emprestimos`,
`admin`, `painel`, `vitrine`), com JavaScript próprio por página. O código compartilhado
foi separado por responsabilidade: `comum.js` contém cliente HTTP, DOM e formatação;
`navegacao.js` contém sessão e cabeçalho; `notificacoes.js` contém sino, polling e rodapé.

**Alternativas descartadas.** SPA com roteador manual: concentraria todo o estado em um
único arquivo, dificultaria explicar cada trecho na arguição e não acrescentaria nada em
termos de requisito atendido.

**Consequências.** Mais arquivos HTML, porém cada um é pequeno, legível e testável
isoladamente. Navegação por links comuns, sem estado global no cliente.

---

## ADR-004 — Regras de negócio nos serviços, nunca nas rotas

**Data:** 20/11/2026
**Status:** aceito

**Contexto.** É comum concentrar validação na rota, o que duplica regra quando a mesma
operação é chamada de dois lugares (API e teste, por exemplo).

**Decisão.** Rotas apenas montam o mapa; controllers traduzem HTTP; services concentram
regra e lançam `ErroHttp`; repositories executam SQL parametrizado.

**Consequências.** A regra é testável sem HTTP e o middleware de erros converte qualquer
`ErroHttp` em resposta JSON consistente. O custo é mais arquivos por funcionalidade.

---

## ADR-005 — Fuso horário fixo no fuso do ICET

**Data:** 21/11/2026
**Status:** aceito

**Contexto.** O sistema usa datas como "hoje" para decidir três coisas: quando um
empréstimo entra em atraso, qual é a próxima data livre de um item e se a data de
retirada informada pelo aluno ainda é válida. Essas comparações dependem do dia
corrente, e o dia corrente depende do fuso horário do processo Node e do servidor
PostgreSQL.

**Decisão.** Fixar `America/Manaus` nos dois lados:

- `src/config/ambiente.js` define `process.env.TZ = 'America/Manaus'` antes de qualquer
  uso de `Date`;
- `scripts/init-db.js` executa `ALTER DATABASE emprestalab SET timezone TO 'America/Manaus'`,
  que vale para todas as conexões futuras do banco.

**Alternativas descartadas.**

1. *Deixar o fuso do sistema operacional.* Funciona na máquina de desenvolvimento, mas o
   comportamento muda se o sistema for instalado em um servidor configurado em UTC.
   A demonstração de 21/11 às 23:30 mostra a diferença: em UTC o servidor acharia que
   era 22/11 e iniciaria um atraso no dia errado.
2. *Trabalhar sempre em UTC e converter na apresentação.* Exige deslocamento manual em
   todas as consultas e aumenta a chance de erro em uma regra de negócio.

**Observação sobre o nome.** A base de fusos horários oficiais (IANA) não tem uma entrada
por cidade: `America/Manaus` representa o fuso do Amazonas (UTC−4, sem horário de verão
desde 2019), que é exatamente o mesmo de Itacoatiara. Não existe — nem precisaria existir —
um `America/Itacoatiara`.

**Consequências.** O comportamento do sistema é o mesmo na máquina de desenvolvimento, no
laboratório e em um servidor na nuvem. Nenhuma data de negócio depende do fuso da máquina.

---

## ADR-006 — Modularizar o JavaScript do navegador por responsabilidade

**Data:** 21/11/2026
**Status:** aceito

**Contexto.** A primeira versão concentrava sessão, navegação, notificações e regras de apresentação em `comum.js`, enquanto `admin.js` e `item.js` ultrapassavam 250 linhas. Arquivos grandes dificultavam a revisão e aumentavam o risco de conflito entre variáveis globais.

**Decisão.** Dividir o front-end em módulos sem framework, carregados em ordem explícita: `comum.js` para infraestrutura do navegador; `navegacao.js` para sessão e cabeçalho; `notificacoes.js` para avisos; `admin-dialogo.js`, `admin-fila.js` e `admin-itens.js` para a administração; `item.js` e `item-timeline.js` para o detalhe. O CSS foi separado nos mesmos grupos de responsabilidade.

**Alternativas descartadas.** Um framework com modules ES: adicionaria uma dependência e uma etapa de build, contrariando o requisito de JavaScript próprio. Um único bundle: dificultaria a leitura individual dos arquivos defendidos na arguição.

**Consequências.** Cada arquivo tem propósito e tamanho rastreável. A ordem dos `<script>` é parte explícita do HTML e deve ser preservada.

---

## ADR-007 — Isolar testes e benchmark em banco PostgreSQL temporário

**Data:** 21/11/2026
**Status:** aceito

**Contexto.** A suíte precisa executar `TRUNCATE`, inserções e verificações de hash, enquanto a demonstração usa o banco `emprestalab`. Executar ambos contra o mesmo banco tornaria a demonstração imprevisível e poderia apagar dados da apresentação.

**Decisão.** O helper de ambiente redireciona `DATABASE_URL` para `emprestalab_test_<pid>` antes de carregar a aplicação. O nome é validado, precisa conter `test`, e uma segunda guarda consulta `current_database()` antes de qualquer `TRUNCATE`. O banco é removido ao final. O benchmark usa o mesmo isolamento e uma carga sintética de 500 itens.

**Consequências.** Testes e benchmark são reproduzíveis e não alteram o banco de demonstração. O preço é o custo de criar e descartar um banco por execução. A medição continua sendo local: não representa latência de produção em nuvem.

---

## ADR-008 — CPF como identificador de acesso

**Data:** 29/11/2026
**Status:** aceito

**Contexto.** O sistema nasceu com e-mail e senha. O RU Digital da UFAM usa CPF e senha, e a coordenação do ICET já trabalha com o CPF como identificador do aluno. Manter e-mail obrigatório criava um dado extra que o aluno teria de inventar, sem relação com o cadastro acadêmico.

**Decisão.** O identificador de acesso passa a ser o CPF. A aplicação remove pontos e traço antes de qualquer uso (`normalizarCpf`), confere o dígito verificador pelo algoritmo módulo 11 (`validarCpf`) e grava apenas os 11 dígitos na coluna `usuarios.cpf`, com `UNIQUE` e `CHECK` de formato. A formatação `000.000.000-00` existe somente na apresentação.

**Alternativas descartadas.** Manter e-mail: não conversa com o padrão institucional e exige um dado que o aluno não usa no dia a dia. CPF com validação apenas no cliente: qualquer chamada direta à API gravaria um CPF inexistente, porque validação no cliente é conveniência, não regra.

**Consequências.** O login fica alinhado ao sistema da universidade e a duplicidade é barrada no banco. Como o CPF é dado pessoal, ele é exibido formatado, nunca em texto puro em consultas públicas, e os valores do `seed` são fictícios. A limitação é conhecida e está registrada: o sistema não consulta a base da UFAM, portanto o CPF identifica a conta, mas não comprova vínculo com o ICET. Essa comprovação exigiria integração institucional, fora do escopo desta entrega.
