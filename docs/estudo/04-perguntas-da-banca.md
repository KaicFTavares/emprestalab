# Perguntas da banca — EmprestaLab

> **Como usar:** leia a pergunta, responda em voz alta **antes** de abrir a resposta. Comece pela curta; se o professor quiser mais, use a longa. O "não dizer" é tão importante quanto o resto: são as frases que transformam uma boa resposta em uma resposta frágil.
>
> **34 perguntas**, agrupadas por tema. Na véspera, treine só as marcadas com ⭐.

---

# A. Visão geral

## Q1 ⭐ — O que é o EmprestaLab e que problema resolve?

**Curta (15 s).**
É um sistema web que controla o empréstimo de componentes e equipamentos dos laboratórios do ICET/UFAM. Ele responde três perguntas que hoje se resolvem por memória ou caderno: o item existe, onde está e está disponível no período que eu preciso.

**Longa (1 min).**
O laboratório tem componentes — Arduinos, sensores, multímetros, impressoras 3D — e os empresta para alunos. Sem sistema, o controle é informal: não se sabe quem está com o quê, o que está atrasado nem se o item estará livre na semana que vem. O EmprestaLab organiza isso em quatro blocos: catálogo público, solicitação com disponibilidade por período, fluxo de aprovação/retirada/devolução e painel de indicadores. O diferencial é a disponibilidade por **intervalo**, não por "está emprestado agora".

**Não dizer.**
"Não sei, foi o professor que pediu." Também não venda como "sistema oficial da UFAM": é trabalho de disciplina, e isso deve ser dito com naturalidade.

---

## Q2 — Por que PostgreSQL e não MySQL ou SQLite?

**Curta.**
Porque a regra central do sistema é uma consulta de intervalos com `generate_series`, `FILTER`, view e constraints — e o PostgreSQL resolve tudo isso muito bem. Além disso, era o SGBD exigido pela disciplina.

**Longa.**
Três razões. Primeira, requisito: o professor exigiu PostgreSQL. Segunda, técnica: a RN04 precisa comparar intervalos e a "próxima data livre" usa `generate_series` para gerar candidatos dentro do banco; o painel usa `count(*) FILTER`, que é sintaxe PostgreSQL. Terceira, operacional: o Neon oferece PostgreSQL gerenciado, então o mesmo schema e as mesmas consultas rodam local e em produção, sem trocar de tecnologia. SQLite não teria a concorrência e os tipos; MySQL exigiria reescrever consultas e perderia alguns recursos.

**Não dizer.**
"Porque é o mais moderno." Não é argumento. O argumento é requisito + consulta + operação.

---

## Q3 ⭐ — Por que CPF em vez de e-mail?

**Curta.**
Porque o RU Digital da UFAM usa CPF e a coordenação do ICET já identifica o aluno assim. E-mail obrigava o aluno a inventar um dado que ele não usa no campus.

**Longa.**
O sistema nasceu com e-mail. Ao alinhar com o padrão institucional, o CPF virou o identificador. A aplicação normaliza (`normalizarCpf` remove pontos e traço), valida o dígito verificador pelo módulo 11 (`validarCpf`) e grava só os 11 dígitos, com `UNIQUE` e `CHECK` no banco. A formatação `000.000.000-00` existe apenas na tela. Isso também evita dois cadastros da mesma pessoa com máscaras diferentes.

**Limitação que vale admitir:** o sistema não consulta a base da UFAM, então o CPF identifica a conta, mas não comprova vínculo com o ICET. Comprovar exigiria integração institucional, fora do escopo.

**Não dizer.**
"CPF é mais seguro que e-mail." Não é sobre segurança; é sobre padrão institucional e usabilidade. E nunca diga que o CPF é validado contra a Receita — ele só passa no dígito verificador.

---

## Q4 — Quais são os perfis e o que cada um pode fazer?

**Curta.**
Visitante vê a vitrine. Aluno solicita, acompanha, cancela e recebe avisos. Administrador faz tudo do aluno e mais: aprova, recusa, registra retirada e devolução, cadastra itens e vê o painel.

**Longa.**
O perfil é um campo `perfil` com dois valores, `ALUNO` e `ADMIN`. Todo cadastro público nasce `ALUNO`; admin só existe via seed/script. O visitante não é um perfil no banco: é a ausência de sessão, e só acessa `/api/publico`. A interface adapta o menu, mas a autorização real está nos middlewares `exigirLogin` e `exigirAdmin`, e no serviço quando a regra depende do dono do registro (cancelamento).

**Não dizer.**
"O admin pode tudo." Ele não pode, por exemplo, cancelar um empréstimo já devolvido nem editar status livremente. A máquina de estados vale para ele também.

---

# B. Arquitetura e camadas

## Q5 ⭐ — Explique a arquitetura em camadas.

**Curta.**
Rota define URL e quem pode; middleware verifica sessão e perfil; controlador lê a requisição e monta a resposta; serviço decide a regra; repositório executa SQL parametrizado. Cada camada só conversa com a vizinha.

**Longa.**
A dependência é sempre `routes → controllers → services → repositories → banco`. Rota não tem regra; controlador não tem SQL; serviço não conhece `res`; repositório não conhece `req`. Isso dá três benefícios: mudança previsível (cada coisa tem um lugar), teste da regra sem subir interface e leitura mais fácil na arguição. O fluxo de uma requisição atravessa essa escada e, se algo falha, o `ErroHttp` sobe até o middleware de erros, que traduz para JSON.

**Não dizer.**
"É MVC." Não é MVC clássico: não há model único, e o serviço é uma camada própria. Se disser MVC, explique a diferença.

---

## Q6 — Por que a regra de negócio fica no serviço e não no controlador?

**Curta.**
Porque a regra precisa ser testável e reutilizável. O controlador só traduz HTTP; se a regra ficasse nele, qualquer nova rota duplicaria a lógica.

**Longa.**
Um exemplo: a RN04 é usada na solicitação e na aprovação. Se estivesse no controlador, eu teria duas cópias. No serviço, `calcularDisponibilidade` é uma função só, chamada nos dois lugares. Além disso, o serviço não recebe `req` nem `res`, então o teste pode chamá-lo direto — e o controlador fica com três linhas, fácil de ler.

**Não dizer.**
"Porque é boa prática." Sempre explique qual problema concreto a prática resolve.

---

## Q7 — Por que não usou um ORM?

**Curta.**
Porque a disciplina cobra SQL e porque a regra central é uma consulta de intervalos. Um ORM esconderia justamente a parte que eu preciso defender.

**Longa.**
Com ORM, a RN04 viraria uma abstração difícil de explicar: `where` com `COALESCE`, comparação estrita e subconsulta. Além disso, o projeto é pequeno; o custo de aprender e configurar o ORM seria maior que o de escrever SQL parametrizado. O SQL fica visível nos repositórios, o que ajuda na manutenção e na defesa. O custo é escrever mais SQL manualmente — eu assumo esse custo.

**Não dizer.**
"ORM é ruim." Não é; é inadequado para este contexto. ORM seria bom em um domínio maior, com muitas entidades e migrations.

---

## Q8 — Por que não usou React/SPA?

**Curta.**
São sete fluxos com públicos diferentes. Páginas separadas têm menos estado global, menos JavaScript por arquivo e navegação por links comuns. A rubrica pede DOM e Fetch, que eu faço sem framework.

**Longa.**
Uma SPA concentraria todo o estado no cliente: usuário, filtros, item atual, modais. Isso dificultaria explicar cada trecho e não acrescentaria requisito atendido. Com páginas separadas, cada HTML é pequeno e cada módulo JS tem uma responsabilidade. O código compartilhado ficou em três arquivos: `comum.js` (HTTP/DOM), `navegacao.js` (sessão/cabeçalho) e `notificacoes.js` (sino). O custo é mais arquivos HTML e navegação com recarregamento; o benefício é simplicidade.

**Não dizer.**
"SPA é melhor, mas não deu tempo." Foi uma decisão, não uma falta.

---

## Q9 — O que acontece desde o clique em "Enviar solicitação" até o banco?

**Curta.**
O JS faz `POST /api/emprestimos` com `item_id` e data; a rota exige login; o controlador chama o serviço; o serviço valida na ordem, calcula disponibilidade, insere e notifica os admins; o repositório executa SQL parametrizado; a resposta é 201.

**Longa.**
O `fetch` envia JSON com `credentials: 'same-origin'`, então o cookie vai junto. O Express já passou pela sessão, que preencheu `req.session.usuario`. A rota `POST /` tem `exigirLogin` e `asyncHandler`. O controlador `solicitar` chama o serviço com o usuário da sessão e o corpo. O serviço valida id, formato da data, data passada, existência/atividade do item, atraso (RN06), duplicidade (RN11) e disponibilidade (RN04). Se passa, `emprestimos.criar` faz o `INSERT` com status `SOLICITADO`, e `notificarAdmins` avisa todos os admins. O controlador responde `201` com o empréstimo criado.

**Não dizer.**
"O JavaScript salva no banco." O navegador nunca fala com o banco; ele fala com a API.

---

# C. Banco de dados

## Q10 ⭐ — Mostre o modelo de dados.

**Curta.**
Seis tabelas: `usuarios`, `categorias`, `itens`, `emprestimos`, `notificacoes` e `sessoes`. O empréstimo é o centro: liga um usuário a um item e guarda o histórico.

**Longa.**
`usuarios` tem CPF único e hash de senha. `categorias` agrupa itens. `itens` tem quantidade, estado e `ativo` para exclusão lógica. `emprestimos` tem as cinco datas (solicitação, início previsto, retirada, previsão, devolução), status, aprovador, estado de devolução e observação. `notificacoes` aponta para usuário e, opcionalmente, empréstimo. `sessoes` guarda a sessão HTTP. As FKs usam `RESTRICT` para preservar histórico; notificações usam `CASCADE` porque perdem sentido sem o empréstimo.

**Não dizer.**
"Tem uma tabela para cada coisa." Seja específico; a banca quer ver que você sabe as relações.

---

## Q11 ⭐ — Por que "atrasado" não é uma coluna?

**Curta.**
Porque é derivado: `status = 'RETIRADO' AND data_prevista < CURRENT_DATE`. Guardar exigiria um processo para atualizar, e se ele falhasse o dado mentiria.

**Longa.**
O mesmo vale para "disponível": é `quantidade_total − empréstimos que se sobrepõem ao período`. Se eu guardasse, teria que atualizar em toda transição e em toda passagem de dia. Um job noturno poderia falhar, e o sistema mostraria "em dia" para um item atrasado. Calculando, o dado está sempre coerente com os fatos. O custo é uma consulta a mais; o benefício é não ter dado derivado inconsistente.

**Não dizer.**
"Porque é mais fácil." Calcular não é mais fácil; é mais correto.

---

## Q12 ⭐ — Por que existem `data_inicio_prevista` e `data_retirada`?

**Curta.**
Porque a reserva começa antes da retirada. `data_inicio_prevista` é o dia combinado; `data_retirada` é o dia real. A disponibilidade usa `COALESCE(data_retirada, data_inicio_prevista)`.

**Longa.**
No modelo inicial havia só `data_retirada` e `data_prevista`. Ao implementar a RN04, apareceu o problema: uma solicitação `APROVADA` ainda não tem `data_retirada`, então a consulta não sabia quando o item estava reservado. A solução foi separar os conceitos. O `COALESCE` usa a data real quando existe e a prevista quando ainda não houve retirada. A constraint `data_retirada >= data_solicitacao` impede retirada antes do pedido. Está registrado no ADR-001.

**Não dizer.**
"São a mesma coisa, só uma é nullable." São conceitos diferentes: reserva e fato.

---

## Q13 ⭐ — Como funciona a RN04?

**Curta.**
Conta quantos empréstimos `APROVADO` ou `RETIRADO` se sobrepõem ao período pedido e subtrai de `quantidade_total`. Se o resultado for menor ou igual a zero, recusa.

**Longa.**
A consulta usa a regra de sobreposição: `COALESCE(data_retirada, data_inicio_prevista) < fim_pedido AND data_prevista > inicio_pedido`. O `COALESCE` resolve o empréstimo aprovado ainda não retirado. O status `SOLICITADO` não conta, porque ainda não foi aprovado e não deve reservar unidade. Se não houver unidade, o sistema ainda busca a próxima data livre com `generate_series` por 90 dias e devolve na mensagem.

**Não dizer.**
"Conta quantos estão emprestados." Não é o total; é a sobreposição com o período.

---

## Q14 — Por que a comparação é estrita (`<` e `>`)?

**Curta.**
Para que períodos que apenas se encostam não disputem a mesma unidade. Se A devolve em 08/12 e B retira em 08/12, o dia 08 é de B.

**Longa.**
Com `<=` e `>=`, um empréstimo que termina no dia 08 bloquearia uma retirada no dia 08, e o item ficaria um dia parado sem necessidade. A comparação estrita implementa intervalos semiabertos `[início, fim)`: o início pertence ao empréstimo, o fim não. O teste `CT-04` cobre exatamente esse caso.

**Não dizer.**
"Usei `<` porque sim." A escolha tem nome: intervalo semiaberto.

---

# D. Sessão e autenticação

## Q15 — Como a senha é protegida?

**Curta.**
Com hash bcrypt, custo 10, com salt automático. O banco guarda só o hash; nem o admin lê a senha. A comparação é feita com `bcrypt.compare`.

**Longa.**
No cadastro, `bcrypt.hash(senha, 10)` gera um hash de 60 caracteres. No login, `bcrypt.compare` verifica sem descriptografar. Hash é mão única; salt faz duas senhas iguais terem hashes diferentes; custo 10 torna a força bruta cara. A coluna `senha_hash` nunca entra na lista de campos públicos do repositório. Existe teste (`CT-02`) que verifica que a senha não aparece em texto no banco.

**Não dizer.**
"A senha é criptografada." Criptografia é reversível; hash não. Essa confusão é clássica e derruba ponto.

---

## Q16 ⭐ — Por que sessão no PostgreSQL e não JWT?

**Curta.**
Porque preciso de logout imediato e a demonstração reinicia o servidor. Sessão no banco sobrevive ao reinício e é revogável com um `DELETE`. JWT exigiria blacklist ou expiração curta.

**Longa.**
`express-session` com `MemoryStore` perderia tudo a cada reinício e vazaria memória. `connect-pg-simple` grava na tabela `sessoes`. O cookie carrega só um id opaco; o conteúdo fica no servidor. JWT é ótimo para muitos serviços independentes, mas aqui adicionaria complexidade — assinatura, expiração, renovação, revogação — sem ganho. O ADR-002 registra a decisão.

**Não dizer.**
"JWT é inseguro." Não é; é inadequado para este caso. E não diga "sessão é mais segura" sem explicar revogação.

---

## Q17 — O que é o cookie e quais flags ele usa?

**Curta.**
`emprestalab.sid`, com `HttpOnly`, `SameSite=Lax`, `Secure` em produção e 8 horas de validade. O valor é um identificador opaco, não a senha.

**Longa.**
`HttpOnly` impede leitura por JavaScript (mitiga roubo via XSS). `SameSite=Lax` impede que outro site dispare POST autenticado (mitiga CSRF). `Secure` só envia em HTTPS. `maxAge` de 8h com `rolling: true` renova a cada resposta. `resave: false` e `saveUninitialized: false` evitam gravar sessão vazia.

**Não dizer.**
"O cookie guarda o usuário e a senha." Não guarda nem um nem outro; guarda o id da sessão.

---

## Q18 ⭐ — Qual foi o bug do `trust proxy`?

**Curta.**
Em produção o login respondia 200, mas o usuário voltava deslogado. A Vercel entrega a requisição como HTTP; com `secure: true`, o Express não gravava o cookie. `app.set('trust proxy', 1)` resolveu.

**Longa.**
O Express decide se pode gravar cookie `secure` com base no protocolo que ele vê. Atrás do proxy da Vercel, ele via HTTP, mesmo com o navegador em HTTPS. Resultado: resposta 200 sem `Set-Cookie`. O `trust proxy` faz o Express confiar no primeiro proxy e ler `X-Forwarded-Proto`. A lição é que funcionar local não prova funcionar em produção; o ambiente muda o significado de "conexão segura".

**Não dizer.**
"Era um bug do Express." Não era; era configuração de ambiente. O Express estava correto ao recusar cookie inseguro.

---

# E. Autorização e segurança

## Q19 — Como funciona o login por CPF?

**Curta.**
Normaliza o CPF, busca no banco, compara a senha com bcrypt e grava `{ id, nome, cpf, perfil }` na sessão. CPF inexistente e senha errada devolvem a mesma mensagem.

**Longa.**
`normalizarCpf` remove tudo que não é dígito, então `529.483.716-19` e `52948371619` são o mesmo registro. `buscarPorCpf` traz o hash. `bcrypt.compare` confere. A mensagem é genérica de propósito: "CPF ou senha incorretos" não revela se o CPF existe. Se o cadastro é novo, ele já autentica; se é login, grava a sessão. O `/api/auth/eu` devolve o usuário para o cabeçalho.

**Não dizer.**
"O CPF é a senha." O CPF é o identificador; a senha é a credencial.

---

## Q20 ⭐ — Como você garante que um aluno não acessa o admin?

**Curta.**
Com `exigirAdmin` nas rotas e `exigirPerfil('ADMIN')` no middleware. A interface esconde o menu, mas a barreira real é o 403 no servidor.

**Longa.**
Todas as rotas administrativas têm `exigirLogin` e `exigirAdmin`. O middleware lê `req.session.usuario.perfil`; se não for `ADMIN`, lança `ErroHttp(403)`. O teste `CT-03` autentica como aluno e chama diretamente as rotas de admin, esperando 403. Além disso, o cancelamento tem checagem de dono no serviço, porque não basta o perfil: o aluno só cancela o próprio pedido.

**Não dizer.**
"Eu escondo o botão." Esconder botão é usabilidade, não segurança. Se disser isso, a banca vai pedir para você chamar a API direto.

---

## Q21 — Qual a diferença entre 401 e 403?

**Curta.**
401 é "não sei quem você é" — falta autenticação. 403 é "sei quem você é, mas você não pode" — falta autorização.

**Longa.**
No projeto, sessão ausente ou expirada devolve 401; aluno tentando aprovar devolve 403; senha errada devolve 401 (credencial inválida). A distinção ajuda o cliente: 401 deve redirecionar para o login; 403 deve mostrar "sem permissão". O `exigirPerfil` devolve 401 se nem logado e 403 se logado com perfil errado.

**Não dizer.**
"401 e 403 são a mesma coisa." São conceitos diferentes e a banca costuma cobrar.

---

## Q22 — Como evita SQL Injection?

**Curta.**
Todas as consultas usam parâmetros `$1`, `$2` e nunca concatenação. O driver envia SQL e valores separadamente; o banco trata valor como dado.

**Longa.**
Exemplo seguro: `SELECT ... WHERE cpf = $1` com `[cpf]`. Se o usuário mandar `' OR 1=1 --`, isso vira uma string procurada, não uma condição. A única exceção aparente é o `CREATE DATABASE` no script de init, mas o nome é validado por regex antes. O resto é 100% parametrizado. Isso atende ao RNF02.

**Não dizer.**
"Uso ORM, então estou protegido." ORM também permite consulta crua vulnerável. O argumento é o parâmetro, não a ferramenta.

---

## Q23 — Como evita XSS?

**Curta.**
Escapando todo texto antes de inserir no HTML, com `escaparHtml`, e usando `textContent`/`createElement` em vez de `innerHTML` com dado de usuário.

**Longa.**
Os dados vêm do banco e podem ter sido digitados por qualquer pessoa. `escaparHtml` troca `&`, `<`, `>`, `"` e `'` por entidades. O projeto também prefere criar nós e definir `textContent` a montar strings HTML. O cookie `HttpOnly` é a segunda camada: mesmo se um XSS executasse, não leria a sessão.

**Não dizer.**
"O banco escapa." O banco não sabe onde o dado será exibido. O escape é responsabilidade da saída.

---

# F. Regras de negócio

## Q24 ⭐ — Descreva o fluxo de um empréstimo.

**Curta.**
O aluno solicita; o sistema valida e cria `SOLICITADO`; o admin aprova ou recusa; aprovado, o admin registra a retirada; depois registra a devolução. O aluno pode cancelar antes da retirada.

**Longa.**
Cada passo grava data e notifica quem precisa saber. A solicitação valida data, item, atraso, duplicidade e disponibilidade. A aprovação revalida a disponibilidade. A retirada grava `data_retirada`; a devolução grava `data_devolucao` e o estado de conservação. O histórico nunca é apagado: devolver muda o status, não remove a linha. A interface mostra só as ações válidas para o status atual.

**Não dizer.**
"O admin aprova e o item é emprestado." Falta a retirada; aprovar não é entregar.

---

## Q25 ⭐ — Como funciona a máquina de estados?

**Curta.**
Uma tabela `TRANSICOES` diz de qual status para qual status cada ação leva. `checarTransicao` recusa com 409 se o status atual não estiver na lista.

**Longa.**
`aprovar` vai de `SOLICITADO` para `APROVADO`; `recusar` de `SOLICITADO` para `RECUSADO`; `retirar` de `APROVADO` para `RETIRADO`; `devolver` de `RETIRADO` para `DEVOLVIDO`; `cancelar` de `SOLICITADO` ou `APROVADO` para `CANCELADO`. Estados finais não recebem ação. A regra fica em um dicionário legível, não espalhada em `if`. O `UPDATE` usa `COALESCE` para gravar só o que mudou.

**Não dizer.**
"O status é um campo que o admin edita." Não é; é consequência de uma ação válida.

---

## Q26 — Por que revalidar a disponibilidade na aprovação?

**Curta.**
Porque entre a solicitação e a aprovação outra pessoa pode ter reservado a última unidade. Aprovar sem reconferir seria confiar em um dado velho.

**Longa.**
A solicitação acontece no dia X; a aprovação pode acontecer no dia X+2. Nesse intervalo, outro aluno pode pedir e ser aprovado. `aprovar()` recalcula `calcularDisponibilidade` com o período original. Se não houver unidade, responde 409 e sugere recusar ou remarcar. O teste `CT-06` cobre esse cenário.

**Não dizer.**
"Já validei na solicitação, então está garantido." Não está; o estado muda.

---

## Q27 — Por que bloquear novo pedido de quem está atrasado?

**Curta.**
Porque o atraso mostra que o aluno não devolveu no prazo. Permitir outro empréstimo aumentaria a chance de perda e injustiça com quem espera. É a RN06.

**Longa.**
A consulta conta empréstimos `RETIRADO` com `data_prevista < CURRENT_DATE`. Se houver, a solicitação recebe 409 com a lista dos atrasos. A devolução atrasada continua permitida: o objetivo é recuperar o item, não punir. Depois de devolver, o status vira `DEVOLVIDO` e o bloqueio cai. É uma regra de política, não técnica — e por isso precisa ser explicada como decisão.

**Não dizer.**
"É para punir o aluno." O sistema não pune; ele protege o patrimônio e organiza a fila.

---

## Q28 — Por que exclusão lógica em vez de `DELETE`?

**Curta.**
Porque o item tem histórico de empréstimos. Apagar quebraria a FK e perderia o registro. `ativo = FALSE` tira do catálogo e preserva tudo.

**Longa.**
`emprestimos.item_id` referencia `itens.id` com `ON DELETE RESTRICT`. Um `DELETE` falharia se houver histórico. Mesmo que não falhasse, apagar perderia a informação de quem usou o quê. A exclusão lógica mantém o item no banco, apenas invisível no catálogo. A quantidade não é zerada, então o item pode ser reativado. O teste `CT-09` verifica que o empréstimo antigo continua consultável.

**Não dizer.**
"É para não dar erro." O motivo é integridade histórica, não conveniência.

---

## Q29 — Como o sistema avisa de atraso sem um cron?

**Curta.**
Quando a lista de notificações é consultada, o serviço busca empréstimos atrasados **sem** aviso de atraso e cria. A consulta usa `NOT EXISTS`, então é idempotente.

**Longa.**
`verificarAtrasos()` chama `listarAtrasosSemAviso()`, que filtra `status = 'RETIRADO'`, `data_prevista < CURRENT_DATE` e `NOT EXISTS (SELECT 1 FROM notificacoes WHERE emprestimo_id = e.id AND tipo = 'ATRASO')`. Rodar dez vezes cria no máximo um aviso por empréstimo. A desvantagem é que o aviso só aparece quando alguém abre o sino; a vantagem é não precisar de infraestrutura de agendamento.

**Não dizer.**
"Tem um job rodando de madrugada." Não tem. Se disser isso, a banca vai pedir o arquivo.

---

# G. Front-end e qualidade

## Q30 — Como o front-end conversa com a API?

**Curta.**
Com `fetch`, por um cliente em `comum.js` que usa `credentials: 'same-origin'`, trata 204, converte erro em `ErroApi` com status e detalhe, e devolve JSON.

**Longa.**
Cada página tem seu módulo. `comum.js` centraliza HTTP, DOM, formatação e escape. `navegacao.js` consulta `/auth/eu` e monta o cabeçalho conforme o perfil. `notificacoes.js` faz polling de 30 s. O tratamento de erro distingue 401 (redireciona para login) de 403/409/422 (mostra mensagem). Não há framework nem bundler: o navegador carrega os módulos diretamente.

**Não dizer.**
"O front-end valida tudo." Ele valida por conveniência; a regra está no servidor.

---

## Q31 — Como garantiu acessibilidade e responsividade?

**Curta.**
HTML semântico, `aria-current`, foco visível, contraste verificado por script (17/17 em WCAG AA), tabelas que viram cartões abaixo de 640 px e notificações em folha inferior no mobile.

**Longa.**
O design system tem tokens de cor e tipografia. O script `tools/contraste.mjs` calcula a razão de contraste dos pares texto/fundo e falha se algum ficar abaixo de 4,5:1. A fonte Inter é auto-hospedada, então não há requisição externa. No mobile, a tabela administrativa vira cartões com rótulos, e o sino vira uma folha inferior. Não é acessibilidade completa — faltam testes com leitor de tela — mas o essencial está coberto e o contraste é automatizado.

**Não dizer.**
"É acessível porque usei HTML." Semântica ajuda, mas não substitui teste de contraste, foco e teclado.

---

## Q32 ⭐ — Como você testou? O que os testes não cobrem?

**Curta.**
24 testes de integração com `node:test` e `supertest` contra PostgreSQL real, em banco temporário isolado. Cobrem autenticação, autorização, disponibilidade, ciclo do empréstimo, vitrine e painel. Não cobrem concorrência real, produção serverless nem acessibilidade completa.

**Longa.**
A suíte cria `emprestalab_test_<pid>` e remove ao final. Uma guarda confere `current_database()` antes de qualquer `TRUNCATE`, para nunca tocar no banco de desenvolvimento. Os testes chamam a API de verdade, porque a regra central é SQL. Exemplos: `CT-04` prova que intervalos encostados não conflitam; `CT-06` prova a revalidação; `CT-03` prova 403 para aluno. Além disso, há benchmark com p50/p95/p99 e verificação de contraste. O que não está coberto: duas requisições simultâneas na última unidade, cold start da Vercel e leitor de tela.

**Não dizer.**
"Testei tudo." Nenhum sistema tem tudo testado. Diga o que falta; isso mostra maturidade.

---

## Q33 — Como publicou? Por que Neon?

**Curta.**
Na Vercel, com `api/index.js` exportando o Express como função serverless e `vercel.json` reescrevendo tudo para ele. O banco é PostgreSQL gerenciado no Neon, conectado por `DATABASE_URL` com SSL.

**Longa.**
A Vercel não hospeda PostgreSQL; ela executa funções. O Neon é PostgreSQL gerenciado — mesmo SGBD, outra máquina. O código, o driver `pg`, o schema e as consultas são idênticos. As variáveis são `DATABASE_URL` (criada pela integração) e `SEGREDO_SESSAO` (definida à mão). Em produção, `NODE_ENV=production` ativa cookie `secure` e SSL. O `trust proxy` é obrigatório. O deploy é manual (`npx vercel --prod`), sem auto-deploy por push.

**Não dizer.**
"Troquei PostgreSQL por Neon." Neon **é** PostgreSQL. Se disser que trocou, perde ponto no requisito.

---

## Q34 ⭐ — Quais são os limites do projeto e o que faria diferente?

**Curta.**
Faltam rate limit no login, regeneração de sessão, atomicidade entre status e notificação, troca de senha e tratamento de concorrência na última unidade. Eu sei onde estão e como corrigir.

**Longa.**
Escolho três. Primeiro, `session.regenerate()` no login: hoje um `sid` fixado antes da autenticação poderia ser reutilizado. Segundo, rate limit: não há proteção contra força bruta. Terceiro, as transições fazem duas escritas independentes — status e notificação; se a segunda falhar, o status fica sem aviso. A correção é envolver em `emTransacao`, que já existe no projeto. Há também a corrida da última unidade, que exigiria transação serializável ou lock por item. Nada disso é invisível para mim; são as próximas correções, em ordem de custo/benefício.

**Não dizer.**
"Não mudaria nada." Essa resposta fecha a porta para a melhor pergunta da banca. E não liste dez limitações sem saber corrigir nenhuma.

---

# Apêndice — Respostas de 15 segundos

Para treinar reflexo. Leia a pergunta, responda em uma frase.

| Pergunta | Resposta de bolso |
|---|---|
| O que é o sistema? | Controle de empréstimo de equipamentos do laboratório, com disponibilidade por período. |
| Stack? | Node.js + Express + PostgreSQL, front-end em HTML/CSS/JS puro. |
| Arquitetura? | Rotas → middlewares → controladores → serviços → repositórios → banco. |
| Regra central? | RN04: sobreposição de intervalos com comparação estrita. |
| Prazo? | 7 dias corridos a partir da retirada prevista, calculado no servidor. |
| Senha? | Hash bcrypt custo 10, nunca texto puro. |
| Sessão? | Cookie opaco + tabela `sessoes` no PostgreSQL. |
| Autorização? | `exigirLogin` e `exigirAdmin`; 401 sem sessão, 403 sem perfil. |
| SQL Injection? | Consultas parametrizadas `$1`, nunca concatenação. |
| XSS? | Escape na saída + `HttpOnly` no cookie. |
| Atraso? | Derivado: `RETIRADO` e `data_prevista < CURRENT_DATE`. |
| Exclusão de item? | Lógica: `ativo = FALSE`, histórico preservado. |
| Notificação de atraso? | Sob demanda, idempotente via `NOT EXISTS`. |
| Deploy? | Vercel serverless + Neon (PostgreSQL gerenciado). |
| Limite principal? | Sem rate limit, sem regeneração de sessão, transição/notificação não atômicas. |

---

**Anterior:** [Exercícios](03-exercicios.md) · **Voltar ao índice:** [Manual de estudo](README.md)
