# 07 — Roteiro de defesa do EmprestaLab

**Defesa individual:** Kaic Fernandes Tavares — matrícula 22351495  
**Disciplina:** Programação Web  
**Data da apresentação:** 01/12/2026  
**Local:** Laboratório 309 — ICET/UFAM  
**Duração:** 15 minutos — 5 minutos de apresentação, 5 minutos de demonstração e 5 minutos de arguição

> Objetivo do roteiro: orientar a ordem das ações e as respostas centrais. As falas devem ser naturalizadas, não decoradas. Em uma demonstração, é mais importante executar o fluxo real com segurança do que tentar mostrar todos os recursos.

## 1 Roteiro de 15 minutos

### 1.1 Bloco A — proposta, justificativa e arquitetura (5 minutos)

### 00:00–00:45 — abertura e problema

**Fala sugerida:**

> Bom dia/boa tarde. Meu nome é Kaic Fernandes Tavares, matrícula 22351495, e vou apresentar o EmprestaLab, um sistema web para gestão de empréstimos de componentes e equipamentos de laboratório do ICET/UFAM. O problema nasceu de uma situação concreta: durante uma disciplina, precisávamos de um componente que existia no campus, mas não havia registro de onde ele estava, de quem estava com ele ou se estaria livre. O controle era informal e não gerava histórico confiável. O EmprestaLab responde a três perguntas: o item existe, onde está e está disponível no período desejado?

**Evidência na tela:** abrir `docs/01-proposta-emprestalab.pdf` ou a Figura 1 do relatório.

### 00:45–01:45 — proposta, público e escopo

**Fala sugerida:**

> A proposta foi aprovada antes do desenvolvimento e define três perfis: visitante, aluno e administrador. O visitante consulta o catálogo público; o aluno solicita e acompanha o empréstimo; o administrador gerencia itens, decide solicitações e consulta indicadores. O escopo foi fechado para incluir o fluxo central — catálogo, disponibilidade, solicitação, aprovação, retirada, devolução, atraso e painel — e excluir integrações que não eram necessárias para demonstrar o valor da solução, como e-mail, pagamento, patrimônio e renovação de prazo.

**Ponto a enfatizar:** a exclusão é uma decisão de prioridade, não uma ausência de plano de trabalho.

### 01:45–03:15 — requisitos, modelo de dados e arquitetura

**Fala sugerida:**

> O levantamento gerou 13 regras de negócio, 20 requisitos funcionais e 10 requisitos não funcionais. Cada requisito possui implementação e evidência de verificação. No modelo relacional, usuários realizam empréstimos, categorias agrupam itens e cada empréstimo referencia um item e pode ter um aprovador. A exclusão de item é lógica para preservar o histórico, enquanto atraso e disponibilidade são calculados para não armazenar dados derivados que poderiam ficar inconsistentes.

> A arquitetura segue a direção rotas, controladores, serviços, repositórios e PostgreSQL. As rotas apenas montam o mapa HTTP; os controladores traduzem requisição e resposta; os serviços concentram as regras; os repositórios isolam o SQL parametrizado. Essa separação reduz dependências e permite que a regra de negócio seja testada sem depender da interface. A interface web usa HTML5, CSS3 e JavaScript próprio, sem framework.

**Evidência na tela:** mostrar, no relatório, o DER, o modelo relacional e a Figura de arquitetura. Se houver apenas um PDF aberto, navegar até a seção 4.

### 03:15–04:20 — implementação, segurança e decisões relevantes

**Fala sugerida:**

> A autenticação usa bcrypt e sessão persistida no PostgreSQL; o cookie é `httpOnly`, usa `SameSite=Lax` e dura oito horas. O frontend esconde ações conforme o perfil, mas a autorização real é repetida no servidor. A vitrine pública usa uma consulta separada que não retorna nome de aluno, e-mail nem histórico, aplicando minimização de dados.

> A regra central usa intervalos semiabertos: uma devolução no dia 10 e uma retirada no dia 10 não conflitam. Para isso, separamos a data prevista da reserva da data efetiva da retirada no ADR-001. A aprovação recalcula a disponibilidade, porque o estado pode ter mudado desde a solicitação. As decisões de arquitetura estão registradas em ADRs, incluindo as alternativas descartadas.

### 04:20–05:00 — resultados e transição para a demonstração

**Fala sugerida:**

> A suíte executa 22 testes de integração, todos aprovados. O benchmark local, com 500 itens, 50 combinações de filtros e 200 medições, apresentou p50 de 2,36 ms, p95 de 3,39 ms e p99 de 4,05 ms, sem erros, contra a meta de p95 inferior a 500 ms. A verificação de contraste aprovou 17 de 17 pares segundo WCAG 2.1 AA. Esses números comprovam o cenário local da versão; não são apresentados como medição de produção. Agora vou demonstrar o sistema em execução.

**Transição:** “Começo pela vitrine pública, que não exige login, e depois executo o fluxo de empréstimo com persistência no PostgreSQL.”

### 1.2 Bloco B — demonstração prática (5 minutos)

### 00:00–00:35 — vitrine pública sem autenticação

1. Abrir `http://localhost:3000`.
2. Mostrar o título, os três totais e os cartões do catálogo.
3. Aplicar o filtro de busca **“Sensor”** e, se rápido, selecionar uma categoria.
4. Explicar que a consulta é pública, paginada e não expõe dados de usuários.

**Fala:** “O visitante descobre o que existe antes de criar uma conta. A listagem pública é separada da autenticada e retorna somente dados do catálogo.”

### 00:35–01:20 — login e área administrativa

1. Clicar em **Entrar ou criar conta**.
2. Entrar com `admin@emprestalab.test` e `Admin@2026`.
3. Mostrar o cabeçalho com **Catálogo**, **Meus empréstimos**, **Administração**, **Painel** e o sino.
4. Abrir **Administração**.

**Fala:** “A sessão identifica o perfil. A navegação muda, mas a proteção da rota é feita no servidor; esconder um botão não é a medida de segurança.”

### 01:20–02:10 — CRUD de item e verificação de persistência

1. Na aba **Itens**, clicar em **Novo item**.
2. Preencher:
   - Nome: `Sensor de demonstração`;
   - Descrição: `Item criado durante a defesa`;
   - Categoria: `Sensores`;
   - Localização: `Lab. 309`;
   - Quantidade: `2`;
   - Estado: `BOM`.
3. Salvar e mostrar a nova linha na tabela.
4. Clicar em **Editar**, alterar a quantidade para `3` e salvar.
5. Atualizar a página com `F5` e confirmar que a alteração persistiu.
6. Clicar em **Desativar**, confirmar e explicar que o registro sai do catálogo, mas o histórico é preservado por exclusão lógica.

**Fala:** “A interface executa create, read, update e delete lógico. O `F5` comprova que o valor alterado foi persistido no PostgreSQL, e não apenas no estado da página.”

> Alternativa se o tempo estiver curto: criar, salvar e desativar o item; omitir a edição.

### 02:10–03:40 — fluxo do empréstimo

1. Ir à aba **Fila de solicitações**.
2. Filtrar por **Solicitados**.
3. Localizar a solicitação de **Ana Beatriz Souza — Sensor DHT11**.
4. Clicar em **Aprovar**. Explicar que a aprovação revalida a RN04.
5. Na linha agora aprovada, clicar em **Registrar retirada**.
6. Na linha agora retirada, clicar em **Registrar devolução**.
7. No diálogo, manter **BOM** e enviar. Mostrar o status **Devolvido**.

**Fala durante as transições:**

> A máquina de estados só aceita transições válidas. Uma solicitação passa por `SOLICITADO`, `APROVADO`, `RETIRADO` e `DEVOLVIDO`; recusa e cancelamento são saídas alternativas. Cada transição grava a data ou a justificativa correspondente e cria uma notificação interna.

> Se a ação receber erro 409, não insistir: abrir a tela de “Meus empréstimos” ou usar o seed restaurado. A causa provável é uma transição anterior já ter sido executada nessa mesma demonstração.

### 03:40–04:25 — perspectiva do aluno, histórico e segurança

1. Clicar em **Sair** no cabeçalho.
2. Entrar como `ana@emprestalab.test` e `Aluno@2026`.
3. Abrir **Meus empréstimos**.
4. Mostrar o histórico e a solicitação de DHT11 como devolvida.
5. Abrir o sino e mostrar a notificação de aprovação/retirada/devolução.
6. Digitar `http://localhost:3000/admin.html` no navegador.

**Fala:** “A sessão do aluno não contém a senha. No histórico, o usuário vê apenas os próprios empréstimos. Ao abrir a rota administrativa diretamente, a interface informa acesso exclusivo; a API também rejeita a operação com 403.”

### 04:25–05:00 — painel, código QR e API

1. Clicar em **Sair**, entrar novamente como administrador e abrir **Painel**.
2. Abrir **Painel** e mostrar:
   - seis indicadores;
   - itens mais utilizados;
   - empréstimos por localização;
   - lista de atrasos.
3. Clicar em **Atualizar**.
4. Abrir `http://localhost:3000/item.html?id=1` e mostrar a etiqueta QR.
5. Em uma aba de terminal previamente preparada, executar:

```bash
curl -s http://localhost:3000/api
```

**Fala final da demonstração:** “O painel compõe quatro consultas em uma resposta administrativa. O código QR é exclusivo do administrador e leva à página do item. Por fim, a rota raiz confirma que a API está ativa. Isso encerra a demonstração funcional.”

### 1.3 Bloco C — arguição individual (5 minutos)

### 00:00–01:30 — síntese oral de 90 segundos

Se o professor convidar para uma síntese antes das perguntas, usar esta estrutura:

> O EmprestaLab resolve a falta de visibilidade e rastreabilidade de recursos compartilhados. A modelagem relacional preserva usuários, itens, categorias, empréstimos e notificações; a arquitetura em camadas mantém regra de negócio fora das rotas e SQL nos repositórios. A RN04 calcula a disponibilidade por intervalos semiabertos e é revalidada na aprovação. A autenticação usa bcrypt e sessão no PostgreSQL. A verificação final possui 22 testes aprovados, benchmark local com p95 de 3,39 ms e contraste 17 de 17 aprovado. As limitações — benchmark local, ausência de HTTPS no ambiente de demonstração e necessidade de transação mais forte para decisões simultâneas — estão documentadas no relatório.

### 00:01:30–05:00 — respostas às perguntas prováveis

| Pergunta provável | Resposta curta e defensável |
|---|---|
| Por que Express e não outro framework? | A disciplina exige Node.js/Express, e a arquitetura em camadas é mais importante que a ferramenta. O Express permite middlewares e rotas explícitos sem adicionar abstração. O JavaScript da interface também é próprio, sem framework, para demonstrar DOM e Fetch API. |
| Por que PostgreSQL e não uma estrutura em memória? | O domínio é relacional e precisa de integridade referencial, unicidade, restrições, agregações e consultas por período. A disponibilidade depende de junção e contagem; JSON em memória não produziria a mesma garantia transacional nem o modelo solicitado. |
| Como a RN04 é calculada? | Para um item com quantidade `Q`, conta-se as reservas aprovadas ou retiradas cujo intervalo semiaberto se sobrepõe a `[inicio, fim)`. A unidade está livre quando `Q - comprometidas > 0`. O fim do período é a devolução prevista. |
| Por que intervalo semiaberto? | Devolução no dia 10 e nova retirada no dia 10 não usam a mesma unidade. Com `[inicio, fim)`, a sobreposição exige `inicio_ocupado < fim_pedido` e `fim_ocupado > inicio_pedido`. O CT-04 cobre exatamente esse limite. |
| Qual a diferença entre `data_inicio_prevista` e `data_retirada`? | A data prevista define o início do período comprometido após a aprovação; a data efetiva registra quando o item realmente saiu. A primeira responde à sobreposição futura; a segunda preserva o fato histórico. Separá-las é o ADR-001. |
| A regra de prazo termina na retirada ou na data prevista? | Na versão implementada, o prazo de sete dias é calculado a partir da data prevista da reserva, para que a unidade permaneça comprometida durante toda a janela reservada. A data efetiva da retirada continua registrada separadamente. |
| Onde ficam as regras de negócio? | Nos serviços. As rotas definem método, URL e autorização; os controladores traduzem HTTP; os repositórios isolam o SQL. Assim, a regra não depende da interface e pode ser reutilizada. |
| Por que o SQL usa parâmetros? | O driver `pg` envia valores separadamente da instrução, evitando concatenação de entrada na consulta. Isso reduz a superfície de injeção de SQL e mantém os filtros opcionais consistentes. |
| Como a senha é protegida? | A senha nunca é gravada em texto puro. O bcrypt gera hash com custo 10; o login compara o hash. O teste CT-02 consulta o banco para confirmar que o hash foi armazenado e que a senha original não aparece. |
| Como a sessão é protegida? | O cookie contém somente o identificador da sessão, é `httpOnly`, usa `SameSite=Lax` e dura oito horas. O estado da sessão fica no PostgreSQL. Em produção, `secure` é habilitado e o serviço deve estar sob HTTPS. |
| Esconder o botão de administrador na interface basta? | Não. A interface apenas melhora a experiência. `exigirLogin` e `exigirAdmin` são middlewares do servidor, e o CT-03 percorre 13 rotas administrativas esperando 403 para o perfil ALUNO. |
| Por que a vitrine pública tem repositório separado? | Para selecionar explicitamente apenas os campos públicos. Isso evita que uma expansão da consulta autenticada exponha nome, e-mail ou histórico por acidente. Os testes verificam a ausência desses campos. |
| Como o atraso é calculado? | O status precisa ser `RETIRADO` e a data prevista deve ser anterior a `CURRENT_DATE`. O cálculo está na visão `vw_emprestimos`; não existe coluna de atraso que possa ficar desatualizada. |
| Atraso impede novo empréstimo? | Sim. A RN06 consulta os empréstimos vencidos do usuário antes de aceitar a solicitação e devolve 409 com a pendência identificada. |
| Como o teste garante que o banco de demonstração não seja apagado? | Testes e benchmark usam um banco PostgreSQL temporário cujo nome contém `test`. Antes de qualquer `TRUNCATE`, o helper consulta `current_database()` e aborta se a regra não for satisfeita. |
| O benchmark comprova desempenho em produção? | Não. Ele comprova a meta declarada no cenário local: 500 itens, 50 filtros, 20 aquecimentos e 200 medições. O p95 foi 3,39 ms e não houve erros. Não inclui rede, balanceamento ou tráfego concorrente; essa limitação está no relatório. |
| Por que 200 medições e não apenas uma média? | Percentis exibem a cauda da distribuição. O p95 e o p99 revelam lentidão que a média poderia ocultar. O script usa o posto mais próximo: `p95 = ordenado[ceil(0,95 × n) - 1]`. |
| Como a acessibilidade foi verificada? | O utilitário `tools/contraste.mjs` aprovou 17 de 17 pares com razão mínima de 4,5:1. A verificação manual cobre rótulos, foco, teclado, responsividade e console. A auditoria de contraste não é apresentada como substituta da revisão humana. |
| O que ainda não está pronto? | A entrega cobre o escopo definido, mas uma implantação real exigiria HTTPS, token CSRF explícito, rotação de segredo, proteção contra força bruta, monitoramento e testes de concorrência na aprovação. Essas limitações são explícitas no relatório. |
| Por que há páginas separadas e não uma SPA? | A rubrica valoriza DOM e Fetch API, e o sistema tem fluxos com acessos diferentes. Páginas separadas evitam estado global desnecessário e deixam cada JavaScript mais legível para a arguição. A decisão está no ADR-003. |
| Como você provaria que a alteração foi persistida? | Atualizo a página depois da escrita e observo o valor no PostgreSQL por meio da nova requisição à API. Na demonstração, o `F5` após editar o item e a passagem para a perspectiva de aluno servem para isso. |
| Qual foi sua maior decisão de engenharia? | Separar reserva de retirada efetiva. Sem `data_inicio_prevista`, a RN04 não conseguia saber quando uma solicitação aprovada começava a comprometer a unidade. O ADR-001 registra o problema, a decisão e as alternativas descartadas. |

## 2 Preparação da estação

### 2.1 Na véspera

1. Executar `npm install`.
2. Copiar `.env.example` para `.env` e configurar `DATABASE_URL` e `SEGREDO_SESSAO`.
3. Executar `npm run db:reset` para restaurar exatamente o baseline de demonstração.
4. Executar, em ordem:

```bash
npm test
npm run benchmark
npm run test:contrast
```

5. Confirmar: 22/22 testes aprovados; benchmark com zero erros; contraste 17/17.
6. Executar `npm start` e deixar o servidor pronto.
7. Abrir as páginas em abas: vitrine, login, administração, painel e terminal.
8. Reduzir o zoom do navegador para 90% ou 100% e colocar o terminal ao lado da interface.

### 2.2 Em 10 minutos antes

1. Encerrar qualquer servidor antigo e iniciar `npm start`.
2. Confirmar no terminal: `EmprestaLab rodando em http://localhost:3000`.
3. Executar `npm run db:reset` para neutralizar alterações de uma defesa anterior.
4. Reiniciar o servidor se o reset for executado com o processo ativo.
5. Fazer `Ctrl+Shift+R` na vitrine.
6. Confirmar login administrativo, acesso à aba **Itens** e renderização do **Painel**.
7. Manter o PDF do relatório aberto na aba de apresentação.
8. Silenciar notificações do sistema e desativar atualização automática do navegador.

## 3 Plano de contingência

| Falha | Ação imediata | Mensagem curta |
|---|---|---|
| Servidor não responde | Conferir o terminal; executar `npm start` | “O processo anterior havia sido encerrado; já reiniciei a aplicação.” |
| Porta 3000 ocupada | Identificar e encerrar apenas o processo do EmprestaLab; usar `PORT=3001` somente como último recurso | “A porta estava ocupada por outro processo local.” |
| Banco com estado inconsistente | Executar `npm run db:reset` e reiniciar o servidor | “Vou restaurar o baseline idempotente da demonstração.” |
| JavaScript antigo no navegador | `Ctrl+Shift+R`; confirmar `?v=1.0.0` no inspetor | “Vou forçar a atualização dos recursos estáticos.” |
| Item ou solicitação não aparece | Atualizar a fila e conferir o filtro; restaurar o seed se necessário | “O registro está na outra situação da máquina de estados.” |
| QR code não abre | Confirmar login ADMIN; abrir `/item.html?id=1`; recarregar | “A etiqueta depende da sessão administrativa.” |
| Falha em teste automatizado | Não corrigir ao vivo sem diagnóstico; mostrar a última execução aprovada do relatório | “A falha atual será tratada fora da demonstração; a última evidência completa está documentada.” |
| PostgreSQL indisponível | Iniciar o serviço local e testar `pg_isready` | “O banco local estava parado; estou restaurando a conexão.” |

Comandos auxiliares:

```bash
curl -fsS http://localhost:3000/api
pg_isready
ss -ltnp | grep ':3000'
```

## 4 Checklist final

### Código e documentação

- [ ] `npm test` aprovado: 22/22.
- [ ] `npm run benchmark`: p95 abaixo de 500 ms e zero erros.
- [ ] `npm run test:contrast`: 17/17.
- [ ] `npm run db:reset`: baseline restaurado.
- [ ] `README.md`, `db/schema.sql`, relatório PDF e guia de execução presentes.
- [ ] GitHub publicado ou URL do repositório acessível ao professor.
- [ ] Commit final com a documentação da apresentação.

### Interface e dados

- [ ] Vitrine pública abre sem sessão.
- [ ] Login administrativo abre Administração e Painel.
- [ ] Fila contém a solicitação de Ana para Sensor DHT11.
- [ ] Aba Itens contém 17 itens ativos do baseline.
- [ ] Aba Categorias contém 6 categorias.
- [ ] Painel mostra 6 indicadores, 5 itens mais usados, 2 localizações e 1 atraso.
- [ ] Item sem unidades continua visível e não pode ser solicitado.
- [ ] Aluno não acessa Administração nem QR administrativo.

### Postura durante a defesa

- [ ] Falar do problema antes da lista de tecnologias.
- [ ] Mencionar uma decisão de arquitetura e seu motivo.
- [ ] Mostrar persistência, não apenas aparência.
- [ ] Informar a limitação do benchmark local sem se desculpar.
- [ ] Se uma pergunta mudar de direção, responder com honestidade técnica: o que foi implementado, por quê e qual limitação permanece.
- [ ] Manter o roteiro como guia; não recitar respostas longas.
