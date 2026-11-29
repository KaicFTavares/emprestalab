# Manual técnico — EmprestaLab

> **Para que serve este manual:** explicar o sistema por dentro, na ordem em que ele foi construído. Começa no caminho de uma requisição e termina nos limites do projeto. É o material que responde às perguntas difíceis da banca.
>
> **Como ler:** são 16 níveis. Os níveis 1–5 são a base; 6–10 são o domínio; 11–16 são engenharia e defesa. Ao longo do texto aparecem blocos **"Se te perguntarem"**, com respostas prontas para a arguição.

![Arquitetura em camadas](../img/estudo/arquitetura.svg)

---

# Nível 1 — O mapa antes do código

## 1.1 Uma requisição, cinco camadas

Tudo no EmprestaLab começa igual: o navegador manda uma requisição HTTP, o Express recebe, e a requisição desce uma escada.

| Camada | Pasta | Pergunta que responde | Exemplo |
|---|---|---|---|
| **Rota** | `src/routes/` | Qual URL, qual método, quem pode? | `PATCH /api/emprestimos/:id/aprovar` |
| **Middleware** | `src/middlewares/` | Está logado? É admin? Deu erro? | `exigirLogin`, `exigirAdmin` |
| **Controlador** | `src/controllers/` | O que veio na requisição e o que devolver? | lê `req.params.id`, responde 200/201/204 |
| **Serviço** | `src/services/` | A regra de negócio permite? | RN04, RN05, RN06, RN11 |
| **Repositório** | `src/repositories/` | Qual SQL executa? | `SELECT ... WHERE item_id = $1` |
| **Banco** | `db/` | O que é fato armazenado? | PostgreSQL |

A regra de dependência é **sempre para baixo**:

```text
routes → controllers → services → repositories → PostgreSQL
```

Nenhuma camada de baixo importa uma de cima. Repositório não conhece `req`, serviço não conhece `res`, controlador não escreve SQL. Se você sabe dizer **onde uma regra mora**, você sabe explicar o sistema.

## 1.2 A árvore de pastas

```text
emprestalab/
├── api/index.js              entrada serverless da Vercel
├── db/
│   ├── schema.sql            tabelas, constraints, índices, view
│   └── seed.sql              dados de demonstração relativos a CURRENT_DATE
├── public/                   tudo que chega ao navegador
│   ├── *.html                sete páginas, uma por fluxo
│   ├── css/                  design system dividido por responsabilidade
│   ├── fonts/                Inter em WOFF2, auto-hospedada
│   └── js/                   um módulo por página + três compartilhados
├── scripts/
│   ├── init-db.js            cria/aplica schema e seed
│   └── init-test-db.js       banco de teste estável
├── src/
│   ├── app.js                montagem do Express
│   ├── server.js             inicialização e encerramento
│   ├── config/               ambiente, pool e sessão
│   ├── controllers/          tradução HTTP ↔ serviço
│   ├── middlewares/          login, perfil e erros
│   ├── repositories/         SQL parametrizado
│   ├── routes/               mapa da API
│   ├── services/             regras de negócio
│   └── utils/                validação, erros e paginação
├── tests/                    24 testes de integração
└── tools/                    benchmark, contraste e gerador de diagramas
```

## 1.3 As três perguntas de arquitetura

**Por que não um ORM?** Porque a disciplina cobra SQL e porque a regra central do sistema (RN04) é uma consulta de sobreposição de intervalos. Um ORM esconderia exatamente a parte que precisa ser defendida. O SQL fica visível em `src/repositories/`.

**Por que não uma SPA?** Porque são sete fluxos com públicos diferentes, e uma SPA concentraria estado global difícil de explicar. Páginas separadas têm menos estado, menos JavaScript por arquivo e navegação por links comuns (ADR-003).

**Por que Express e não algo maior?** Porque o problema é CRUD com regras claras. Express é pequeno, explícito e deixa o caminho da requisição visível — o que ajuda na própria defesa.

> **Se te perguntarem:** "Por que essa separação em camadas?"
> "Para que cada mudança tenha um lugar previsível. Se a regra de prazo muda, eu mexo no serviço; se o filtro muda, no repositório; se a URL muda, na rota. Isso também permite testar a regra sem subir a interface."

---

# Nível 2 — A porta de entrada: `server.js` e `app.js`

## 2.1 `server.js`: falhar cedo

O `server.js` não sobe o servidor antes de conversar com o banco:

```js
async function iniciar() {
  const { banco, versao } = await testarConexao();
  const servidor = app.listen(porta, () => { /* ... */ });

  async function encerrar(sinal) {
    servidor.close(async () => {
      await fecharPool();
      process.exit(0);
    });
  }
  process.on('SIGINT', () => encerrar('SIGINT'));
  process.on('SIGTERM', () => encerrar('SIGTERM'));
}
```

Duas decisões aparecem aqui:

1. **Testar a conexão antes de abrir a porta.** Se o PostgreSQL estiver fora do ar, o erro aparece no terminal na hora, e não na primeira requisição do usuário.
2. **Encerramento ordenado.** Em `SIGINT`/`SIGTERM`, o servidor para de aceitar conexões e fecha o pool. Isso evita conexões penduradas no banco.

## 2.2 `app.js`: a ordem importa

```js
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));
app.use(criarSessao());
app.use(express.static(path.join(__dirname, '..', 'public'), {
  extensions: ['html'],
  setHeaders(res, caminho) {
    if (/\.(?:html|css|js)$/.test(caminho)) {
      res.setHeader('Cache-Control', 'no-store');
    }
  },
}));
app.use('/api', rotas);
app.use(rotaNaoEncontrada);
app.use(tratadorDeErros);
```

Cada linha tem uma razão:

| Linha | Por quê |
|---|---|
| `disable('x-powered-by')` | não anuncia "Express" no cabeçalho; reduz informação para um atacante |
| `trust proxy = 1` | atrás da Vercel a conexão chega em HTTP; sem isso o cookie `secure` não é gravado |
| `json({ limit: '100kb' })` | a API só recebe JSON pequeno; limite evita corpo gigante |
| `criarSessao()` antes das rotas | toda rota autenticada depende de `req.session` |
| `static` antes de `/api` | o navegador recebe HTML/CSS/JS direto do disco |
| `extensions: ['html']` | permite `/login` em vez de `/login.html` |
| `no-store` em HTML/CSS/JS | evita demonstrar com JavaScript antigo em cache |
| `rotaNaoEncontrada` | rota de API inexistente responde 404 em JSON, não HTML |
| `tratadorDeErros` por último | o Express só reconhece o tratador se ele vier depois de tudo |

## 2.3 O caminho completo de `GET /api/itens/4`

1. `app.js` recebe a requisição.
2. `express.json` não faz nada (não há corpo).
3. `criarSessao` lê o cookie `emprestalab.sid`, consulta `sessoes` e preenche `req.session`.
4. `express.static` não encontra `/api/itens/4` e passa adiante.
5. `rotas` monta em `/api`; `itens.rotas.js` casa `GET /:id`.
6. `exigirLogin` verifica `req.session.usuario`; sem sessão → 401.
7. `controlador.detalhar` valida o id e chama o serviço.
8. `itens.servico.detalhar` busca o item, os períodos ocupados e decide `permitir_solicitacao`.
9. `itens.repositorio.buscarPorId` executa o SQL parametrizado.
10. O controlador responde `200` com `{ dados: item }`.
11. Se qualquer passo lançar `ErroHttp`, o `tratadorDeErros` traduz para JSON com o status certo.

> **Se te perguntarem:** "O que acontece quando alguém abre `/painel.html` sem login?"
> "O arquivo HTML é público, mas a página chama `GET /api/auth/eu`; sem sessão a API responde 401 e o JavaScript redireciona para o login. Os dados do painel vêm de `GET /api/painel/resumo`, que exige login **e** perfil ADMIN. Ou seja: esconder a tela não é a proteção; a proteção está no servidor."

---

# Nível 3 — Rotas e controladores: tradução, não decisão

## 3.1 O mapa de rotas

| Prefixo | Arquivo | Autenticação |
|---|---|---|
| `/api/auth` | `autenticacao.rotas.js` | cadastro e login públicos; logout e `/eu` exigem login |
| `/api/publico` | `publico.rotas.js` | nenhuma (vitrine) |
| `/api/itens` | `itens.rotas.js` | login em tudo; escrita e QR só ADMIN |
| `/api/categorias` | `categorias.rotas.js` | login em tudo; escrita só ADMIN |
| `/api/emprestimos` | `emprestimos.rotas.js` | login em tudo; admin na fila e nas transições |
| `/api/notificacoes` | `notificacoes.rotas.js` | login; cada um só vê as suas |
| `/api/painel` | `painel.rotas.js` | login + ADMIN |

## 3.2 Ordem das rotas: o detalhe que quebra

```js
// itens.rotas.js
rotas.get('/localizacoes', ...);
rotas.get('/:id/qrcode', exigirAdmin, ...);
rotas.get('/:id/disponibilidade', ...);
rotas.get('/:id', ...);
rotas.get('/', ...);
```

`/localizacoes` vem **antes** de `/:id`. Se viesse depois, o Express leria `localizacoes` como um id e o controlador responderia "identificador inválido". O mesmo acontece em `emprestimos.rotas.js`, onde `/meus` vem antes de `/:id`.

> Isso é uma pergunta clássica de banca: "por que a ordem das rotas importa?" Porque o Express usa a **primeira** rota que casa, não a mais específica.

## 3.3 Controlador fino

Um controlador bom tem três linhas:

```js
async function aprovar(req, res) {
  const emprestimo = await servico.aprovar(lerId(req), req.session.usuario);
  return res.json({ dados: emprestimo });
}
```

Ele não decide se pode aprovar, não valida status, não escreve SQL. Ele:

- lê `req.params`, `req.body`, `req.query` e `req.session`;
- chama o serviço;
- escolhe o status HTTP (`200`, `201` ou `204`);
- devolve JSON no formato `{ dados: ... }`.

O formato de resposta é consistente: sucesso tem `dados`; erro tem `erro` e, às vezes, `detalhe`.

## 3.4 `asyncHandler`: por que ele existe

Express 4 não captura rejeições de `async` automaticamente. Sem o wrapper, um `await` que falha vira "unhandled promise rejection" e a requisição fica pendurada.

```js
function asyncHandler(manipulador) {
  return (req, res, proximo) => {
    Promise.resolve(manipulador(req, res, proximo)).catch(proximo);
  };
}
```

Ele transforma qualquer erro assíncrono em `next(erro)`, que é o que o `tratadorDeErros` espera.

## 3.5 `ErroHttp`: a regra não conhece HTTP

O serviço lança:

```js
throw new ErroHttp(409, 'Você já tem uma solicitação ativa deste item...');
```

O middleware traduz:

```js
if (erro instanceof ErroHttp) {
  return res.status(erro.status).json({
    erro: erro.message,
    ...(erro.detalhe ? { detalhe: erro.detalhe } : {}),
  });
}
```

Vantagem: a regra de negócio não precisa receber `res`, não chama `res.status`, não monta JSON. Ela só diz **o que impediu** e **com que gravidade**.

## 3.6 A tabela de status do projeto

| Status | Significado | Exemplo real no EmprestaLab |
|---|---|---|
| **200** | ok | login, listagem, transição concluída |
| **201** | criado | cadastro, item, solicitação |
| **204** | ok sem corpo | logout, desativar item |
| **400** | requisição malformada | CPF inválido, senha curta, motivo < 5 caracteres |
| **401** | não autenticado | sessão ausente/expirada, senha errada |
| **403** | autenticado sem permissão | aluno tentando aprovar |
| **404** | não existe | item/emprestimo/notificação inexistente |
| **409** | conflito com o estado | sem unidade livre, CPF duplicado, transição inválida |
| **422** | formato ok, valor inválido | data no passado, data impossível (`2026-02-31`) |
| **500** | erro inesperado | banco fora do ar |

**409 vs 422** é a distinção que mais rende ponto. `422` é "o valor está errado por si" (data passada). `409` é "o valor está certo, mas o estado atual não permite" (sem unidade livre; empréstimo já devolvido).

## 3.7 Erros do PostgreSQL também são traduzidos

| Código PG | Significado | Resposta |
|---|---|---|
| `23505` | violação de UNIQUE | 409 "Já existe um registro com este valor" |
| `23503` | violação de FK | 409 "vinculado a outros dados" |
| `23514` | violação de CHECK | 400 "não atende às regras do banco" |

Isso é defesa em profundidade: mesmo que a validação do serviço falhe, o banco ainda barra.

> **Se te perguntarem:** "Por que validar no servidor se o JavaScript já valida?"
> "Validação no cliente é conveniência; no servidor é regra. Qualquer pessoa pode chamar a API direto com `curl` e ignorar o JavaScript. Por isso o CPF é conferido em `usuarios.servico.js`, e o banco ainda tem `UNIQUE` e `CHECK` como última barreira."

---

# Nível 4 — Serviços: onde o negócio acontece

## 4.1 O que é um serviço

Serviço é a camada que **decide**. Ele recebe dados já extraídos da requisição, consulta repositórios e ou lança `ErroHttp` ou devolve o resultado.

| Serviço | Decide sobre |
|---|---|
| `usuarios.servico.js` | cadastro, CPF, senha, login |
| `itens.servico.js` | catálogo, detalhe, disponibilidade, CRUD de item |
| `categorias.servico.js` | CRUD e bloqueio de exclusão com itens |
| `emprestimos.servico.js` | solicitação, listagens, prazo |
| `emprestimos.transicoes.servico.js` | aprovar, recusar, retirar, devolver, cancelar |
| `emprestimos.disponibilidade.servico.js` | cálculo da RN04 |
| `notificacoes.servico.js` | avisos, atrasos idempotentes |

## 4.2 A ordem das validações da solicitação

`solicitar()` em `emprestimos.servico.js` segue uma ordem deliberada:

1. **`item_id` é inteiro positivo?** → 400
2. **Data no formato `AAAA-MM-DD` e existente?** → 422
3. **Data é hoje ou depois?** → 422 (RN10)
4. **Item existe?** → 404
5. **Item está ativo?** → 409
6. **Item tem quantidade > 0?** → 409 (RN09)
7. **Aluno tem atraso?** → 409 (RN06)
8. **Aluno já tem pedido vivo do mesmo item?** → 409 (RN11)
9. **Há unidade livre no período?** → 409 (RN04)

A ordem não é arbitrária: primeiro o que o usuário **corrige sozinho** (data, campo), depois o que depende do **estado do laboratório** (item, atraso, disponibilidade). Assim a primeira mensagem que ele recebe é a mais acionável.

> **Se te perguntarem:** "Por que não junta todas as validações e devolve tudo de uma vez?"
> "Porque a segunda validação pode depender da primeira. Não faz sentido consultar disponibilidade de um item cujo id é inválido. A ordem também garante que a mensagem seja a mais útil, não a mais técnica."

## 4.3 Validação duplicada é intencional

O CPF é validado em três lugares:

1. **JavaScript** — máscara e feedback imediato (conveniência).
2. **Serviço** — dígito verificador, duplicidade, mensagem clara (regra).
3. **Banco** — `UNIQUE` e `CHECK (cpf ~ '^[0-9]{11}$')` (garantia final).

Não é redundância por descuido: cada camada tem um papel. Se o serviço tiver um bug, o banco ainda impede dois CPFs iguais. Se o banco mudar, o serviço ainda dá a mensagem certa.

## 4.4 Login com mensagem genérica

```js
const credenciaisInvalidas = new ErroHttp(
  401,
  'CPF ou senha incorretos. Confira os dados e tente novamente.'
);
if (!usuario) throw credenciaisInvalidas;
const senhaConfere = await bcrypt.compare(String(senha), usuario.senha_hash);
if (!senhaConfere) throw credenciaisInvalidas;
```

CPF inexistente e senha errada produzem **a mesma** resposta. Isso evita enumeração de CPFs: um atacante não consegue descobrir quem tem conta testando CPFs.

> **Se te perguntarem:** "Qual a diferença entre 401 e 403?"
> "401 é 'não sei quem você é' — falta autenticação. 403 é 'sei quem você é, mas você não pode' — falta autorização. No login com senha errada eu uso 401; no aluno tentando aprovar, 403."

---

# Nível 5 — Banco de dados

![Modelo de dados](../img/estudo/modelo-dados.svg)

## 5.1 As seis tabelas

### `usuarios`

```sql
CREATE TABLE usuarios (
  id          SERIAL PRIMARY KEY,
  nome        VARCHAR(120) NOT NULL,
  cpf         CHAR(11)     NOT NULL,
  senha_hash  VARCHAR(60)  NOT NULL,
  perfil      VARCHAR(10)  NOT NULL DEFAULT 'ALUNO',
  criado_em   TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT usuarios_cpf_unico     UNIQUE (cpf),
  CONSTRAINT usuarios_cpf_formato   CHECK (cpf ~ '^[0-9]{11}$'),
  CONSTRAINT usuarios_perfil_valido CHECK (perfil IN ('ALUNO', 'ADMIN')),
  CONSTRAINT usuarios_nome_minimo   CHECK (char_length(trim(nome)) >= 3)
);
```

- `cpf` é `CHAR(11)`, sempre sem máscara. A formatação existe só na tela.
- `senha_hash` tem 60 caracteres porque é o tamanho fixo do bcrypt.
- `perfil` tem `DEFAULT 'ALUNO'`: cadastro público nunca cria admin.
- `UNIQUE` e `CHECK` são a garantia final, independente do código.

### `categorias`

Nome único, descrição opcional. A FK de `itens` usa `ON DELETE RESTRICT`: apagar categoria com item vinculado é bloqueado pelo banco, além da checagem no serviço.

### `itens`

```sql
quantidade_total INTEGER NOT NULL DEFAULT 1,
estado           VARCHAR(10) NOT NULL DEFAULT 'BOM',
ativo            BOOLEAN NOT NULL DEFAULT TRUE,

CONSTRAINT itens_quantidade_nao_negativa CHECK (quantidade_total >= 0),
CONSTRAINT itens_estado_valido CHECK (estado IN ('NOVO', 'BOM', 'REGULAR', 'RUIM')),
CONSTRAINT itens_nome_minimo CHECK (char_length(trim(nome)) >= 2)
```

`ativo` implementa a **exclusão lógica** (RN08). Desativar não apaga: o item sai do catálogo, mas o histórico de empréstimos continua íntegro. Um `DELETE` quebraria a FK de `emprestimos`.

### `emprestimos`

É a tabela central. As datas têm significados distintos:

| Coluna | Significado | Quando é preenchida |
|---|---|---|
| `data_solicitacao` | dia do pedido | no `INSERT`, default `CURRENT_DATE` |
| `data_inicio_prevista` | dia combinado para retirar | informada pelo aluno |
| `data_retirada` | dia em que saiu de fato | na transição `retirar` |
| `data_prevista` | devolução prevista | `data_inicio_prevista + 7` |
| `data_devolucao` | dia em que voltou | na transição `devolver` |

Constraints que contam história:

```sql
CONSTRAINT emprestimos_status_valido CHECK (
  status IN ('SOLICITADO','APROVADO','RECUSADO','RETIRADO','DEVOLVIDO','CANCELADO')
),
CONSTRAINT emprestimos_prazo_positivo CHECK (data_prevista > data_inicio_prevista),
CONSTRAINT emprestimos_retirada_coerente CHECK (
  data_retirada IS NULL OR data_retirada >= data_solicitacao
),
CONSTRAINT emprestimos_devolucao_coerente CHECK (
  data_devolucao IS NULL OR (data_retirada IS NOT NULL AND data_devolucao >= data_retirada)
)
```

A última é especialmente importante: **não existe devolução sem retirada**, nem devolução anterior à retirada. O banco recusa um estado impossível.

### `notificacoes`

`tipo` tem `CHECK` com sete valores (`SOLICITACAO`, `APROVACAO`, `RECUSA`, `RETIRADA`, `ATRASO`, `DEVOLUCAO`, `CANCELAMENTO`). `ON DELETE CASCADE` no empréstimo: se o empréstimo sumisse, o aviso perderia sentido. `lida` começa `FALSE`.

### `sessoes`

Criada pelo `connect-pg-simple`, mas declarada no schema para que o banco seja completo e o `db:reset` possa limpá-la. Guarda `sid`, `sess` (JSON) e `expire`.

## 5.2 Por que não existe coluna "atrasado" nem "disponível"

Porque são **dados derivados**. Se você guarda `atrasado = true`, precisa de um processo para virar `false` quando o item volta — e, se esse processo falhar, o dado mente.

O sistema calcula:

```sql
(e.status = 'RETIRADO' AND e.data_prevista < CURRENT_DATE) AS atrasado
```

e

```sql
quantidade_total - (empréstimos que se sobrepõem ao período)
```

Guardar o que dá para calcular é convidar o dado a ficar errado. Essa é uma das cinco ideias centrais do projeto.

## 5.3 A view `vw_emprestimos`

```sql
CREATE VIEW vw_emprestimos AS
SELECT
  e.id, e.status,
  e.data_solicitacao::text       AS data_solicitacao,
  e.data_inicio_prevista::text   AS data_inicio_prevista,
  e.data_retirada::text          AS data_retirada,
  e.data_prevista::text          AS data_prevista,
  e.data_devolucao::text         AS data_devolucao,
  u.nome AS usuario_nome,
  i.nome AS item_nome,
  i.localizacao,
  c.nome AS categoria_nome,
  (e.status = 'RETIRADO' AND e.data_prevista < CURRENT_DATE) AS atrasado,
  CASE WHEN e.status = 'RETIRADO'
       THEN (e.data_prevista - CURRENT_DATE)
       ELSE NULL END AS dias_restantes
FROM emprestimos e
JOIN usuarios u ON u.id = e.usuario_id
JOIN itens i ON i.id = e.item_id
JOIN categorias c ON c.id = i.categoria_id;
```

Três decisões:

1. **Centraliza o cálculo do atraso.** Histórico do aluno e fila do admin usam a mesma definição.
2. **Converte datas para texto.** O driver `pg` devolve `DATE` como `Date` com fuso; a API precisa responder sempre `AAAA-MM-DD`. O `::text` elimina essa variação.
3. **Não guarda nada.** É uma consulta salva, não uma tabela materializada. Está sempre atualizada.

## 5.4 Índices

| Índice | Consulta que atende |
|---|---|
| `idx_itens_categoria` | filtro por categoria |
| `idx_itens_ativo` | catálogo só com ativos |
| `idx_emprestimos_item (item_id, status)` | RN04: contar empréstimos de um item |
| `idx_emprestimos_usuario (usuario_id, status)` | "meus empréstimos" e RN06 |
| `idx_emprestimos_status` | fila do admin por status |
| `idx_notificacoes_usuario (usuario_id, lida)` | sino e contador de não lidas |

Índice não é enfeite: ele é a razão de a consulta de disponibilidade não varrer a tabela inteira. Em um banco pequeno a diferença é invisível; em um banco com histórico, é a diferença entre 5 ms e 500 ms.

## 5.5 Pool, SQL parametrizado e transações

O pool (`src/config/db.js`) mantém até 10 conexões abertas e as reaproveita. Abrir uma conexão TCP a cada requisição seria caro.

Toda consulta usa `$1`, `$2`, nunca concatenação:

```js
await consultar(
  'SELECT id, nome, cpf, perfil FROM usuarios WHERE cpf = $1',
  [cpf]
);
```

Isso é o que impede **SQL Injection**. O driver envia o SQL e os valores separadamente; o banco trata o valor como dado, nunca como comando. Um `cpf` igual a `' OR 1=1 --` vira uma string procurada, não uma condição verdadeira.

O arquivo também oferece `emTransacao(operacao)`, que faz `BEGIN`/`COMMIT`/`ROLLBACK` na mesma conexão:

```js
async function emTransacao(operacao) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await operacao(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
}
```

> **Honestidade técnica:** o helper existe, mas as transições atuais (`aprovar`, `devolver` etc.) fazem duas escritas independentes — mudam o status e depois gravam a notificação. Se a segunda falhar, o status fica gravado sem o aviso. É uma limitação conhecida, e a correção é envolver as duas operações em `emTransacao`. Dizer isso na defesa vale mais do que fingir que está resolvido.

## 5.6 `DATE`, fuso e `CURRENT_DATE`

As datas do domínio são `DATE`, não `TIMESTAMPTZ`. O que importa é **o dia** da retirada, não a hora. Isso evita bugs de "retirei às 23h e o sistema achou que era outro dia".

O fuso é fixado em dois lugares:

- **Node:** `process.env.TZ = 'America/Manaus'` em `src/config/ambiente.js`;
- **PostgreSQL:** `ALTER DATABASE ... SET timezone TO 'America/Manaus'` em `scripts/init-db.js`.

Sem isso, um servidor em UTC consideraria "hoje" um dia diferente do usuário em Manaus entre 20h e 0h. A regra de atraso e a data mínima de retirada quebrariam nesse intervalo.

## 5.7 Seed idempotente e relativo

O `seed.sql` usa `ON CONFLICT DO NOTHING` e `CURRENT_DATE`:

```sql
INSERT INTO emprestimos (usuario_id, item_id, aprovador_id, data_solicitacao,
                         data_inicio_prevista, data_retirada, data_prevista, status)
VALUES (..., CURRENT_DATE - 12, CURRENT_DATE - 12, CURRENT_DATE - 12, CURRENT_DATE - 5, 'RETIRADO');
```

Resultado: em qualquer dia da apresentação existe um empréstimo atrasado, um no prazo, uma solicitação pendente, um aprovado aguardando retirada e um devolvido no histórico. A demonstração nunca começa vazia.

> **Se te perguntarem:** "Por que não usar `created_at` e calcular tudo em JavaScript?"
> "Porque o banco é o lugar certo para agregar e comparar datas. Calcular em JavaScript exigiria trazer todas as linhas para a memória — o que não escala — e duplicaria a regra de atraso em cada tela."

---

# Nível 6 — Sessão e autenticação

![Login, cookie e sessão](../img/estudo/sessao.svg)

## 6.1 O que é guardado onde

| Lugar | O que guarda | O que **não** guarda |
|---|---|---|
| Navegador | cookie `emprestalab.sid` (id opaco) | senha, perfil, dados pessoais |
| Tabela `sessoes` | JSON da sessão + expiração | senha em texto |
| `req.session.usuario` | `{ id, nome, cpf, perfil }` | hash da senha |
| Tabela `usuarios` | hash bcrypt | senha em texto |

A senha nunca vai para o cookie. Mesmo que alguém leia o cookie, vê só um identificador aleatório.

## 6.2 bcrypt: hash, não criptografia

```js
const CUSTO_BCRYPT = 10;
const senhaHash = await bcrypt.hash(senha, CUSTO_BCRYPT);
// ...
const senhaConfere = await bcrypt.compare(String(senha), usuario.senha_hash);
```

- **Hash é mão única.** Não existe "descriptografar" o hash.
- **Salt automático.** O bcrypt gera um salt por senha; duas pessoas com a mesma senha têm hashes diferentes.
- **Custo 10.** Cada incremento dobra o trabalho. Custo 10 é o equilíbrio recomendado entre segurança e tempo de login.
- **`compare` em tempo constante.** Evita ataques de temporização.

O `bcryptjs` foi escolhido em vez de `bcrypt` porque é JavaScript puro e funciona em ambiente serverless sem compilação nativa.

## 6.3 O cookie

```js
cookie: {
  httpOnly: true,
  sameSite: 'lax',
  secure: emProducao,
  maxAge: 8 * 60 * 60 * 1000,
}
```

| Flag | Protege contra | Como |
|---|---|---|
| `httpOnly` | XSS | JavaScript da página não lê o cookie |
| `sameSite: 'lax'` | CSRF | outro site não dispara POST autenticado |
| `secure` | interceptação | cookie só trafega em HTTPS (produção) |
| `maxAge: 8h` | sessão eterna | expira em 8 horas |
| `rolling: true` | inatividade | cada resposta renova o prazo |

`resave: false` e `saveUninitialized: false` evitam gravar sessão vazia a cada visita. Só existe linha em `sessoes` depois do login.

## 6.4 O bug do `trust proxy`

Este é o melhor caso para contar na defesa, porque é um bug real com causa não óbvia.

**Sintoma:** em produção, o login respondia `200`, mas a requisição seguinte voltava deslogada.

**Causa:** a Vercel termina o HTTPS no proxy e entrega a requisição ao Express como HTTP. Com `cookie.secure = true`, o Express se recusa a gravar um cookie em conexão que ele considera insegura. O navegador recebia a resposta sem `Set-Cookie`.

**Correção:**

```js
app.set('trust proxy', 1);
```

Isso diz ao Express para confiar no primeiro proxy e ler `X-Forwarded-Proto`. A conexão passa a ser vista como HTTPS e o cookie é gravado.

**Lição:** funcionar localmente não prova funcionar em produção. O ambiente muda o significado de "conexão segura".

## 6.5 Cadastro, login, logout

- **Cadastro** (`POST /api/auth/cadastro`): valida, faz hash, cria com perfil `ALUNO` e **já autentica** (`req.session.usuario = usuario`). Menos atrito para quem chegou na aula.
- **Login** (`POST /api/auth/login`): normaliza CPF, busca, compara hash, grava a sessão.
- **Logout** (`POST /api/auth/logout`): `req.session.destroy()` e `clearCookie`. Responde `204`.
- **`/eu`** (`GET /api/auth/eu`): devolve o usuário da sessão; é o que o cabeçalho usa para saber o perfil.

## 6.6 Limitações conscientes

| Limitação | Consequência | Como resolveria |
|---|---|---|
| Sem `session.regenerate()` no login | risco de *session fixation* | regenerar o id após autenticar |
| Sem rate limit no login | permite tentativa e erro | limitar por IP/CPF |
| Sem bloqueio por tentativas | idem | contador + atraso progressivo |
| Sem troca de senha | usuário não corrige senha vazada | fluxo autenticado de troca |
| Sem recuperação de senha | depende da coordenação | token por e-mail |

> **Se te perguntarem:** "Esse sistema é seguro?"
> "Para o escopo acadêmico, cobre o essencial: senha com bcrypt, sessão no servidor, cookie HttpOnly/Secure/SameSite, SQL parametrizado, autorização no servidor e escape de HTML. Não é um sistema bancário: faltam rate limit, regeneração de sessão e recuperação de senha. Eu sei onde estão esses buracos e sei como fechá-los."

---

# Nível 7 — Autorização

## 7.1 Dois middlewares, duas perguntas

```js
function exigirLogin(req, res, proximo) {
  if (!req.session?.usuario) {
    return proximo(new ErroHttp(401, 'Sua sessão expirou. Entre novamente para continuar.'));
  }
  return proximo();
}

function exigirPerfil(perfil) {
  return (req, res, proximo) => {
    if (!req.session?.usuario) return proximo(new ErroHttp(401, '...'));
    if (req.session.usuario.perfil !== perfil) {
      return proximo(new ErroHttp(403, `Esta ação exige o perfil ${perfil}...`));
    }
    return proximo();
  };
}
const exigirAdmin = exigirPerfil('ADMIN');
```

- `exigirLogin` responde **401** (não sei quem é).
- `exigirAdmin` responde **401** se nem logado, **403** se logado sem perfil.

## 7.2 Onde cada um é aplicado

```js
// itens.rotas.js
rotas.use(exigirLogin);                 // tudo exige login
rotas.get('/:id/qrcode', exigirAdmin);  // QR só admin
rotas.post('/', exigirAdmin);           // escrita só admin
rotas.put('/:id', exigirAdmin);
rotas.delete('/:id', exigirAdmin);
```

```js
// emprestimos.rotas.js
rotas.use(exigirLogin);
rotas.get('/', exigirAdmin);            // fila só admin
rotas.patch('/:id/aprovar', exigirAdmin);
rotas.patch('/:id/recusar', exigirAdmin);
rotas.patch('/:id/retirar', exigirAdmin);
rotas.patch('/:id/devolver', exigirAdmin);
rotas.patch('/:id/cancelar', asyncHandler(controlador.cancelar)); // aluno também
```

O cancelamento é a exceção: o aluno pode cancelar **o próprio** pedido. Isso não pode ser resolvido só por middleware, porque depende do dono do registro. A checagem fica no serviço:

```js
if (emprestimo.usuario_id !== usuario.id && usuario.perfil !== 'ADMIN') {
  throw new ErroHttp(403, 'Você só pode cancelar os próprios pedidos.');
}
```

> **Ponto de defesa:** autorização em duas camadas. O middleware barra por **perfil**; o serviço barra por **propriedade**. Um aluno não cancela o pedido do outro nem chamando a API direto.

## 7.3 A interface não é a autorização

O JavaScript esconde "Administração" e "Painel" para quem não é admin, e esconde "Cancelar" quando o status não permite. Isso é **usabilidade**, não segurança.

A prova está no teste `CT-03`: ele autentica como aluno e chama diretamente as rotas de admin, esperando 403 em todas. Se a única proteção fosse esconder o botão, o teste falharia.

> **Se te perguntarem:** "Se eu escondo o botão, por que preciso do middleware?"
> "Porque esconder o botão não impede ninguém de chamar a URL. O middleware é a barreira real; o botão escondido é só conveniência visual."

---

# Nível 8 — Catálogo, filtros e paginação

## 8.1 O padrão `($n IS NULL OR ...)`

O catálogo tem quatro filtros independentes: busca, categoria, localização e disponibilidade. Montar SQL por concatenação seria trabalhoso e abriria risco de injeção. A solução é uma consulta só, com parâmetros nulos:

```sql
WHERE i.ativo = TRUE
  AND ($1::text IS NULL OR i.nome ILIKE '%' || $1 || '%'
       OR COALESCE(i.descricao, '') ILIKE '%' || $1 || '%')
  AND ($2::int  IS NULL OR i.categoria_id = $2)
  AND ($3::text IS NULL OR i.localizacao = $3)
```

Se o filtro não foi informado, o serviço manda `null` e a condição é ignorada. Uma consulta atende **todas** as combinações (2⁴ = 16), sem concatenar nada.

`ILIKE` é o `LIKE` sem diferenciar maiúsculas. `COALESCE(descricao, '')` evita que descrição nula quebre a busca.

## 8.2 Disponibilidade "agora" é diferente de disponibilidade "no período"

Esta é a distinção que mais confunde. Existem duas perguntas:

| Pergunta | Onde | Comparação |
|---|---|---|
| "Quantas unidades estão no laboratório **agora**?" | `CAMPOS_ITEM` | `inicio <= CURRENT_DATE AND data_prevista >= CURRENT_DATE` |
| "Quantas estarão livres **no período que vou pedir**?" | `contarComprometidasNoPeriodo` | `inicio < fim_pedido AND data_prevista > inicio_pedido` |

A primeira usa comparação **inclusiva** (`<=`, `>=`) porque um item que vence hoje ainda está com o colega até ser devolvido. A segunda usa comparação **estrita** (`<`, `>`) porque períodos que apenas se encostam não disputam a mesma unidade.

Por isso o cartão pode dizer "5 de 5 disponíveis" e o pedido para a semana que vem ser recusado: agora está livre, no período não está.

## 8.3 Paginação

```js
const POR_PAGINA_PADRAO = 12;
const POR_PAGINA_MAXIMO = 50;

const pagina = Math.max(1, Number.parseInt(query.pagina, 10) || 1);
const porPagina = Math.min(Math.max(1, solicitado), POR_PAGINA_MAXIMO);
```

- página nunca menor que 1;
- tamanho nunca maior que 50, para ninguém pedir a tabela inteira;
- `deslocamento = (pagina - 1) * porPagina`.

O total vem de `count(*) OVER()` na mesma consulta:

```sql
SELECT *, count(*) OVER() AS total
FROM base
ORDER BY nome
LIMIT $5 OFFSET $6
```

Isso evita uma segunda consulta só para contar. O serviço remove o campo `total` de cada linha antes de responder.

## 8.4 A vitrine usa um repositório separado

`itens-publico.repositorio.js` devolve **somente**:

```text
id, nome, descricao, categoria, localizacao, quantidade_total, disponiveis_agora
```

Nunca nome de aluno, CPF ou histórico. É minimização de dados (LGPD) e menor privilégio. Existe teste automatizado que verifica que a resposta pública não contém dados de usuário.

> **Se te perguntarem:** "Por que não reutilizar o mesmo repositório do catálogo autenticado?"
> "Porque o catálogo autenticado pode devolver mais campos, e um dia alguém adicionaria um campo sensível sem perceber. Separar o repositório torna o vazamento impossível por construção, não por disciplina."

---

# Nível 9 — Disponibilidade (RN04): o coração do sistema

![Como o sistema calcula disponibilidade](../img/estudo/disponibilidade.svg)

## 9.1 A pergunta certa

Disponibilidade **não** é "o item está emprestado?". É:

> Quantas unidades estão comprometidas entre a data de retirada e a data de devolução?

Um item com 5 unidades pode ter 1 reservada e ainda oferecer 4. Um item com 1 unidade pode estar livre hoje e ocupado amanhã.

## 9.2 A matemática da sobreposição

Dois intervalos se sobrepõem quando:

```text
início A < fim B   E   fim A > início B
```

A comparação é **estrita**. Se A termina em 17/01 e B começa em 17/01, eles se **encostam**, não se sobrepõem. O dia 17 pertence a B; A devolve no início do dia 17.

O SQL:

```sql
SELECT count(*)::int AS comprometidas
FROM emprestimos
WHERE item_id = $1
  AND status IN ('APROVADO', 'RETIRADO')
  AND COALESCE(data_retirada, data_inicio_prevista) < $2   -- $2 = fim do novo pedido
  AND data_prevista > $3                                   -- $3 = início do novo pedido
```

Por que `COALESCE(data_retirada, data_inicio_prevista)`? Porque um empréstimo `APROVADO` ainda não foi retirado: o início do período ocupado é a data combinada. Depois da retirada, vale a data real. Essa é a razão de existirem as duas colunas (ADR-001).

E o cálculo final:

```js
disponiveis = item.quantidade_total - comprometidas;
```

## 9.3 Exemplo com números

Item com `quantidade_total = 5`.

| Empréstimo | Status | Início ocupado | Fim | Sobrepondo [30/11, 07/12)? |
|---|---|---|---|---|
| A | APROVADO | 30/11 | 07/12 | sim |
| B | RETIRADO | 28/11 | 02/12 | sim |
| C | RETIRADO | 10/12 | 17/12 | não |

`comprometidas = 2`; `disponiveis = 3`. O aluno pode pedir, mesmo que o selo "agora" diga outra coisa.

## 9.4 A próxima data livre

Quando não há unidade, o sistema não responde só "não". Ele procura a primeira data em que o pedido caberia:

```sql
SELECT candidata::date AS data
FROM generate_series($2::date, $2::date + 90, interval '1 day') AS candidata
WHERE (
  SELECT count(*)
  FROM emprestimos e
  WHERE e.item_id = $1
    AND e.status IN ('APROVADO', 'RETIRADO')
    AND COALESCE(e.data_retirada, e.data_inicio_prevista) < candidata::date + $4::int
    AND e.data_prevista > candidata::date
) < $3::int
ORDER BY candidata
LIMIT 1
```

`generate_series` cria até 91 datas candidatas **dentro do banco**. Uma consulta resolve o problema, em vez de até 91 idas e voltas entre Node e PostgreSQL. O limite de 90 dias evita varredura sem fim.

## 9.5 Revalidação na aprovação

Entre a solicitação e a aprovação, outra pessoa pode reservar a última unidade. Por isso `aprovar()` recalcula a disponibilidade:

```js
const { disponiveis } = await calcularDisponibilidade(
  item,
  emprestimo.data_inicio_prevista,
  emprestimo.data_prevista
);
if (disponiveis <= 0) {
  throw new ErroHttp(409, 'Não há mais unidades livres deste item no período pedido...');
}
```

Aprovar sem reconferir seria confiar em uma foto velha do banco.

## 9.6 A corrida que ainda existe

Duas requisições simultâneas podem, em teoria, ambas lerem "1 disponível" e ambas criarem a solicitação. O código atual não usa `SERIALIZABLE` nem lock explícito, então essa janela existe.

Como resolver:

1. **Transação com `SERIALIZABLE`** e retry em conflito;
2. **`SELECT ... FOR UPDATE`** na linha do item;
3. **Constraint de exclusão** no PostgreSQL para impedir sobreposição por unidade (mais complexo, porque o modelo permite quantidade > 1);
4. **Lock advisory** por `item_id`.

> **Se te perguntarem:** "E se dois alunos pedirem a última unidade ao mesmo tempo?"
> "Na prática, a segunda aprovação é barrada porque a disponibilidade é reconferida. Mas entre a leitura e a escrita existe uma janela de corrida. Eu sei disso e a correção seria uma transação serializável ou um lock por item. Não implementei porque o volume do laboratório não justifica, e prefiro dizer isso a fingir que é atômico."

---

# Nível 10 — Máquina de estados

![Máquina de estados do empréstimo](../img/estudo/estados-emprestimo.svg)

## 10.1 A tabela de transições

```js
const TRANSICOES = {
  aprovar:  { de: 'SOLICITADO',            para: 'APROVADO' },
  recusar:  { de: 'SOLICITADO',            para: 'RECUSADO' },
  retirar:  { de: 'APROVADO',              para: 'RETIRADO' },
  devolver: { de: 'RETIRADO',              para: 'DEVOLVIDO' },
  cancelar: { de: ['SOLICITADO','APROVADO'], para: 'CANCELADO' },
};
```

Isso é um **dicionário de dados** que descreve o domínio. Não há `if` espalhado por dez arquivos: a regra está em um lugar, legível.

## 10.2 `checarTransicao`

```js
function checarTransicao(emprestimo, acao) {
  const transicao = TRANSICOES[acao];
  const exigidos = Array.isArray(transicao.de) ? transicao.de : [transicao.de];

  if (!exigidos.includes(emprestimo.status)) {
    throw new ErroHttp(409,
      `Esta ação não vale para um empréstimo com status ${emprestimo.status}. ` +
      `O registro precisa estar como ${exigidos.join(' ou ')}.`,
      { status_atual: emprestimo.status, status_esperado: exigidos });
  }
  return transicao;
}
```

A mensagem diz **o que era esperado** e **o que está**, não só "erro". Isso ajuda o administrador a entender por que o botão não funcionou.

## 10.3 Ações e efeitos colaterais

| Ação | De → Para | Grava | Notifica |
|---|---|---|---|
| aprovar | SOLICITADO → APROVADO | `aprovador_id` | aluno (aprovação) |
| recusar | SOLICITADO → RECUSADO | `aprovador_id`, `observacao` (motivo) | aluno (recusa + motivo) |
| retirar | APROVADO → RETIRADO | `aprovador_id`, `data_retirada` | aluno (prazo) |
| devolver | RETIRADO → DEVOLVIDO | `aprovador_id`, `data_devolucao`, `estado_devolucao`, `observacao` | aluno (devolução) |
| cancelar | SOLICITADO/APROVADO → CANCELADO | nada além do status | administradores |

Estados finais (`DEVOLVIDO`, `RECUSADO`, `CANCELADO`) não recebem novas ações. Não existe "desdevolver" nem "reaprovar".

## 10.4 O `COALESCE` do `UPDATE`

```sql
UPDATE emprestimos
   SET status           = $2,
       aprovador_id     = COALESCE($3, aprovador_id),
       data_retirada    = COALESCE($4, data_retirada),
       data_devolucao   = COALESCE($5, data_devolucao),
       estado_devolucao = COALESCE($6, estado_devolucao),
       observacao       = COALESCE($7, observacao)
 WHERE id = $1
```

Cada transição manda só o que muda. `COALESCE` mantém o valor antigo quando o parâmetro é `null`. Assim uma função só atende aprovar, retirar e devolver, sem sobrescrever dados com nulo.

## 10.5 Devolução atrasada é permitida

`devolver` só exige status `RETIRADO`. Não exige `data_prevista >= CURRENT_DATE`. Isso é proposital: o item atrasado **precisa** voltar. O atraso fica no histórico como fato, não como bloqueio.

Quem bloqueia é a **nova solicitação** (RN06), não a devolução.

> **Se te perguntarem:** "Por que não deixar o admin editar o status livremente?"
> "Porque status é consequência de uma ação, não um campo de formulário. Se fosse editável, daria para 'devolver' um item que nunca saiu. A tabela de transições garante que cada estado só é alcançável pelo caminho válido."

---

# Nível 11 — Notificações

## 11.1 Dois destinatários

```js
// uma pessoa
await notificacoes.notificar({ usuarioId, emprestimoId, tipo, mensagem });

// todos os admins, em uma instrução
INSERT INTO notificacoes (usuario_id, emprestimo_id, tipo, mensagem)
SELECT id, $1, $2, $3 FROM usuarios WHERE perfil = 'ADMIN';
```

`INSERT ... SELECT` evita um `INSERT` por administrador. Se amanhã houver cinco admins, continua sendo uma ida ao banco.

## 11.2 A idempotência do aviso de atraso

O aviso de atraso não depende de cron. Ele é criado quando alguém abre a lista:

```js
async function verificarAtrasos() {
  const pendentes = await emprestimos.listarAtrasosSemAviso();
  for (const emprestimo of pendentes) { /* cria ATRASO */ }
  return pendentes.length;
}
```

E a consulta só traz empréstimos **sem** aviso de atraso:

```sql
AND NOT EXISTS (
  SELECT 1 FROM notificacoes n
   WHERE n.emprestimo_id = e.id AND n.tipo = 'ATRASO'
)
```

Rodar dez vezes dá o mesmo resultado de rodar uma. Isso é **idempotência**: a operação pode ser repetida sem efeito colateral.

## 11.3 Polling de 30 segundos

O sino atualiza a cada 30 s:

```js
function iniciarSino(intervalo = 30000) {
  // ...
  setInterval(atualizar, intervalo);
}
```

Por que polling e não WebSocket? Porque o volume é baixo, o requisito é simples e WebSocket adicionaria estado de conexão, reconexão e mais conceitos para defender. Polling é a solução mais burra que atende.

O contador mostra `9+` a partir de 10 para não quebrar o layout.

## 11.4 Marcar como lida exige ser o dono

```sql
UPDATE notificacoes SET lida = TRUE WHERE id = $1 AND usuario_id = $2
```

Se a notificação não for do usuário, `rowCount` é 0 e o serviço responde 404. Não existe "marcar a notificação do colega".

> **Se te perguntarem:** "Como o sistema avisa que um empréstimo atrasou sem um job rodando?"
> "O aviso é criado sob demanda, quando a lista de notificações é consultada. A consulta só busca atrasos que ainda não têm aviso, então é idempotente. É uma escolha consciente: sem infraestrutura de agendamento, com uma pequena latência até alguém abrir o sino."

---

# Nível 12 — Painel de indicadores

## 12.1 Agregação com `FILTER`

```sql
SELECT
  count(*) FILTER (WHERE status = 'RETIRADO')::int AS ativos,
  count(*) FILTER (WHERE status = 'RETIRADO'
                     AND data_prevista < CURRENT_DATE)::int AS atrasados,
  count(*) FILTER (WHERE status = 'SOLICITADO')::int AS solicitacoes_pendentes,
  count(*) FILTER (WHERE status = 'DEVOLVIDO'
                     AND data_devolucao >= date_trunc('month', CURRENT_DATE))::int AS devolvidos_no_mes,
  (SELECT count(*)::int FROM itens WHERE ativo = TRUE) AS itens_cadastrados,
  (SELECT count(*)::int FROM categorias) AS categorias,
  (SELECT count(*)::int FROM usuarios WHERE perfil = 'ALUNO') AS alunos
FROM emprestimos;
```

`FILTER` é mais legível que `SUM(CASE WHEN ... THEN 1 ELSE 0 END)` e faz uma única varredura. Os subselects trazem contagens de outras tabelas sem multiplicar linhas.

## 12.2 Os três blocos

| Bloco | Consulta | Detalhe |
|---|---|---|
| Itens mais usados | `LEFT JOIN` + `HAVING count(e.id) > 0` | item sem empréstimo não aparece no ranking |
| Empréstimos por localização | `GROUP BY i.localizacao` | conta total e quantos estão em uso |
| Empréstimos atrasados | `status = 'RETIRADO' AND data_prevista < CURRENT_DATE` | inclui aluno, CPF, item e dias de atraso |

O painel é uma **foto**: não atualiza sozinho. O botão "Atualizar" refaz a chamada. Isso é suficiente e evita polling desnecessário em uma tela que a coordenação abre esporadicamente.

> **Se te perguntarem:** "Por que calcular os indicadores no banco e não em JavaScript?"
> "Porque o banco é especializado em agregar. Trazer todos os empréstimos para contar no navegador seria lento e trafegaria dados que o painel nem mostra. Além disso, a definição de 'atrasado' fica em um lugar só."

---

# Nível 13 — Front-end

## 13.1 Sete páginas, um módulo por fluxo

| Página | JavaScript | Responsabilidade |
|---|---|---|
| `index.html` | `vitrine.js` | catálogo público e números |
| `login.html` | `login.js` | entrar e criar conta |
| `catalogo.html` | `catalogo.js` | filtros e paginação |
| `item.html` | `item.js`, `item-timeline.js` | detalhe, linha do tempo, solicitação |
| `meus-emprestimos.html` | `meus-emprestimos.js` | pedidos do aluno |
| `admin.html` | `admin.js`, `admin-fila.js`, `admin-itens.js`, `admin-dialogo.js` | fila, itens, categorias |
| `painel.html` | `painel.js` | indicadores |

Compartilhados:

- `comum.js` — cliente HTTP, DOM, formatação, escape;
- `navegacao.js` — sessão e cabeçalho;
- `notificacoes.js` — sino, polling e rodapé.

## 13.2 O cliente HTTP

```js
const api = {
  base: '/api',
  async enviar(caminho, metodo, corpo) {
    const opcoes = {
      method: metodo,
      headers: api.cabecalhos(corpo !== undefined),
      credentials: 'same-origin',
    };
    if (corpo !== undefined) opcoes.body = JSON.stringify(corpo);

    const resposta = await fetch(/* ... */);
    if (resposta.status === 204) return null;

    const dados = await resposta.json();
    if (!resposta.ok) {
      throw new ErroApi(dados.erro, resposta.status, dados.detalhe);
    }
    return dados;
  },
};
```

`credentials: 'same-origin'` é o que faz o navegador enviar o cookie de sessão. Sem isso, toda requisição autenticada voltaria 401.

`ErroApi` carrega `status` e `detalhe`, então a tela pode decidir: 401 → redirecionar para login; 409 → mostrar mensagem; 400 → destacar campo.

## 13.3 Escape de HTML

```js
function escaparHtml(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (caractere) => {
    return `&#${ENTIDADES_HTML[caractere.charCodeAt(0)]};`;
  });
}
```

Os dados vêm do banco e podem ter sido digitados por qualquer usuário. Inserir sem escape abriria XSS. O projeto usa entidades numéricas para que o próprio código-fonte não dependa de literais HTML.

> **Ponto de defesa:** o back-end também não confia no front-end. Mas o front-end não confia no dado do back-end para montar HTML. As duas pontas se protegem.

## 13.4 Sem framework

Não há React, Vue ou bundler. O JavaScript:

- seleciona elementos com `$`/`$$`;
- cria nós com `criarElemento`;
- usa `addEventListener`;
- busca dados com `fetch`.

Isso atende à rubrica (manipulação de DOM + Fetch API) e deixa cada arquivo legível. O custo é mais código manual; o benefício é não esconder o comportamento atrás de um framework.

## 13.5 Acessibilidade e responsividade

- HTML semântico (`header`, `nav`, `main`, `section`, `table`);
- `aria-current="page"` no link ativo;
- foco visível e navegação por teclado nos diálogos;
- contraste verificado por script: **17/17 pares** aprovados em WCAG 2.1 AA;
- tabelas viram cartões abaixo de 640 px;
- notificações viram folha inferior no mobile;
- fonte Inter auto-hospedada (sem Google Fonts, sem requisição externa).

> **Se te perguntarem:** "Por que auto-hospedar a fonte?"
> "Porque elimina uma dependência externa, funciona offline e não envia o IP do usuário para um terceiro. Também deixa a demonstração estável se a internet do laboratório cair."

---

# Nível 14 — Testes, benchmark e contraste

## 14.1 A suíte

`npm test` usa `node:test` + `supertest`. Resultado atual: **24 testes, 24 aprovados**.

| Arquivo | Testes | Cobre |
|---|---|---|
| `autenticacao.test.js` | 4 | CPF único, bcrypt, dígito verificador, normalização |
| `autorizacao.test.js` | 3 | 403 para aluno, 401 sem sessão, escrita só admin |
| `ciclo-emprestimo.test.js` | 5 | retirada/devolução, recusa, ocorrência, cancelamento, item sem unidades |
| `disponibilidade.test.js` | 3 | intervalos encostados, próxima data, revalidação |
| `emprestimos.test.js` | 5 | prazo de 7 dias, atraso, exclusão lógica, duplicidade, data passada |
| `publico-painel.test.js` | 4 | vitrine sem dados de usuário, categorias públicas, painel, QR |

Os testes usam um banco temporário `emprestalab_test_<pid>`, removido ao final. Uma guarda confere `current_database()` antes de qualquer `TRUNCATE`, para nunca apagar o banco de desenvolvimento.

## 14.2 Por que teste de integração, não unitário

A regra mais importante do sistema (RN04) é uma consulta SQL. Testar o serviço com o repositório mockado provaria que o mock funciona, não que o SQL está certo. O teste sobe o Express com `supertest`, usa PostgreSQL real e verifica o comportamento de ponta a ponta.

## 14.3 O que os testes provam

- CPF com máscara e sem máscara são o mesmo registro;
- senha nunca aparece em texto no banco;
- aluno recebe 403 em todas as rotas de admin;
- intervalos que se encostam não disputam unidade;
- aprovação revalida disponibilidade;
- prazo é exatamente 7 dias;
- atraso bloqueia nova solicitação;
- item desativado preserva histórico;
- vitrine não vaza dados de usuário.

## 14.4 O que os testes **não** provam

- concorrência real (duas requisições simultâneas);
- comportamento em produção serverless;
- rate limit (não existe);
- recuperação de senha (não existe);
- acessibilidade completa (só contraste é automatizado).

Saber dizer isso é mais forte do que dizer "está tudo testado".

## 14.5 Benchmark

`npm run benchmark` mede `GET /api/itens` com:

- 500 itens no banco;
- 50 combinações de filtros;
- 20 requisições de aquecimento;
- 200 medições;
- p50, p95 e p99.

A meta é **p95 < 500 ms**. O relatório fica em `docs/benchmark-rnf01.md` e registra a limitação: é medição local, não representa a latência de produção com rede e cold start.

## 14.6 Contraste

`npm run test:contrast` percorre os pares texto/fundo do design system e calcula a razão de contraste. **17/17** passam em WCAG 2.1 AA. É um teste que quase ninguém faz em trabalho de faculdade — e rende ponto.

> **Se te perguntarem:** "Como você sabe que funciona?"
> "Com 24 testes de integração contra PostgreSQL real, um benchmark com percentis e uma verificação automatizada de contraste. E sei dizer o que eles não cobrem: concorrência, produção e acessibilidade além do contraste."

---

# Nível 15 — Publicação: Vercel + PostgreSQL gerenciado

![Publicação: Vercel + PostgreSQL gerenciado](../img/estudo/publicacao.svg)

## 15.1 O que muda e o que não muda

**Não muda:** o código Express, o driver `pg`, o `schema.sql`, o `seed.sql` e todas as consultas. Continua sendo PostgreSQL.

**Muda:** onde o processo roda e onde o banco está.

```text
Local:      node src/server.js  →  PostgreSQL local (porta 5432)
Produção:   api/index.js        →  Neon (PostgreSQL gerenciado, SSL)
```

A Vercel não hospeda PostgreSQL. Ela executa funções serverless. O Neon é um PostgreSQL gerenciado — não é outro banco, é o mesmo SGBD em outra máquina.

## 15.2 `api/index.js` e `vercel.json`

```js
// api/index.js
const app = require('../src/app');
module.exports = app;
```

```json
{
  "functions": {
    "api/index.js": { "includeFiles": "public/**" }
  },
  "rewrites": [{ "source": "/(.*)", "destination": "/api" }]
}
```

- `api/index.js` exporta o app em vez de abrir porta.
- `rewrites` manda tudo para a função; o Express resolve estáticos e API.
- `includeFiles` garante que `public/` vá no pacote da função.

## 15.3 Variáveis de ambiente

| Variável | Origem | Papel |
|---|---|---|
| `DATABASE_URL` | integração Neon | conexão com o PostgreSQL |
| `SEGREDO_SESSAO` | definida à mão | assinatura do cookie |
| `NODE_ENV` | Vercel define `production` | ativa cookie `secure` e SSL |

Sem `SEGREDO_SESSAO`, o app encerra na inicialização com mensagem explícita. Falhar cedo é melhor que rodar com segredo vazio.

## 15.4 Os três detalhes que quebram em produção

1. **`trust proxy`** — sem ele, cookie `secure` não é gravado (o bug já contado).
2. **SSL** — em produção, o pool usa `ssl: { rejectUnauthorized: false }` para aceitar o certificado do Neon.
3. **Pool e serverless** — cada instância pode abrir até 10 conexões. Muitas instâncias simultâneas podem estourar o limite do banco. Em escala, a solução é usar o pooler do Neon (PgBouncer) ou reduzir `max`.

## 15.5 Cache

HTML, CSS e JavaScript são servidos com `Cache-Control: no-store`. Em um sistema que muda durante a apresentação, isso evita que o navegador use uma versão antiga. O custo é mais tráfego; o benefício é consistência na demo.

## 15.6 Publicar

```bash
npx vercel          # primeiro deploy e vínculo
npx vercel --prod   # produção
```

O projeto **não** tem auto-deploy por push. Publicar é um comando explícito — o que evita que um commit intermediário vá ao ar durante a preparação.

> **Se te perguntarem:** "Por que Neon se o professor exige PostgreSQL?"
> "Porque Neon **é** PostgreSQL. A exigência é o SGBD, não o computador onde ele roda. A Vercel é serverless e não oferece PostgreSQL local, então o banco precisa ser um serviço gerenciado. O driver, o schema e as consultas são exatamente os mesmos."

---

# Nível 16 — Trade-offs, limites e evolução

## 16.1 As decisões que valem defesa

| ADR | Decisão | Alternativa descartada | Consequência |
|---|---|---|---|
| 001 | `data_inicio_prevista` separada de `data_retirada` | usar `data_solicitacao` como início | reserva funciona antes da retirada |
| 002 | sessão no PostgreSQL | JWT ou memória | sobrevive a reinício |
| 003 | páginas separadas | SPA | menos estado global |
| 004 | regra no serviço | regra na rota | testável e reutilizável |
| 005 | fuso `America/Manaus` | UTC | "hoje" é o dia do ICET |
| 006 | JS modular por responsabilidade | um arquivo único | legível |
| 007 | banco de teste isolado | usar o de desenvolvimento | segurança nos testes |
| 008 | CPF como identificador | e-mail | alinhado ao RU Digital |

## 16.2 Limites conhecidos (diga você mesmo)

| Limite | Impacto | Correção |
|---|---|---|
| Sem rate limit | login pode ser atacado por força bruta | middleware por IP/CPF |
| Sem regeneração de sessão | *session fixation* | `req.session.regenerate()` no login |
| Sem CSRF token | depende só de `SameSite=Lax` | token sincronizador |
| Sem troca/recuperação de senha | usuário depende da coordenação | fluxo autenticado + e-mail |
| Transição + notificação não atômicas | status pode ficar sem aviso | `emTransacao` |
| Corrida na última unidade | duas solicitações podem passar | `SERIALIZABLE` ou lock |
| Sem gestão de usuários | admin não cria/desativa contas | CRUD administrativo |
| Sem log de auditoria | não se sabe quem mudou o quê e quando | tabela de eventos |
| CPF não comprova vínculo | qualquer CPF válido cria conta | integração institucional |
| Sem paginação em "meus" | histórico grande carrega tudo | paginação |

> **Estratégia de defesa:** quando a banca perguntar "o que falta?", não diga "nada". Escolha dois ou três limites desta tabela, explique o impacto e a correção. Isso mostra maturidade, não fragilidade.

## 16.3 O que quebraria em escala

1. **`count(*)` de disponibilidade por requisição** — com milhões de empréstimos, o índice ajuda, mas o cálculo continua por item. Solução: cache ou tabela de reservas agregada.
2. **Polling de 30 s por usuário** — 1.000 usuários = ~33 req/s só de sino. Solução: WebSocket ou SSE.
3. **Pool de 10 por instância** — muitas funções serverless simultâneas estouram conexões. Solução: pooler.
4. **Painel com agregações em tempo real** — cresce com o histórico. Solução: views materializadas ou cache.
5. **Sem fila para notificações** — se o envio crescer, a transição fica mais lenta. Solução: fila.

## 16.4 O que eu faria na versão 2

Em ordem de custo/benefício:

1. envolver transição + notificação em `emTransacao`;
2. `session.regenerate()` no login;
3. rate limit no login;
4. troca de senha;
5. paginação em "meus empréstimos";
6. teste de concorrência para a última unidade;
7. log de auditoria.

> **Se te perguntarem:** "Se você tivesse mais uma semana, o que faria?"
> "Fecharia as três lacunas que eu já sei nomear: atomicidade entre status e notificação, regeneração de sessão e rate limit no login. São correções pequenas e de alto impacto; features novas viriam depois."

---

# Apêndice A — Arquivo → responsabilidade

| Arquivo | Responsabilidade |
|---|---|
| `src/server.js` | testar banco, abrir porta, encerrar ordenado |
| `src/app.js` | montar Express, estáticos, sessão, rotas, erros |
| `src/config/ambiente.js` | carregar `.env`, exigir variáveis, fixar fuso |
| `src/config/db.js` | pool, `consultar`, `emTransacao` |
| `src/config/sessao.js` | cookie, store PostgreSQL, 8h |
| `src/middlewares/autenticacao.js` | `exigirLogin` |
| `src/middlewares/autorizacao.js` | `exigirAdmin` |
| `src/middlewares/erros.js` | 404 e tradução de erros |
| `src/utils/erros.js` | `ErroHttp`, `asyncHandler` |
| `src/utils/validacao.js` | CPF, senha, data, soma de dias |
| `src/utils/paginacao.js` | página, limite, deslocamento |
| `src/services/emprestimos.servico.js` | solicitar, listar, prazo |
| `src/services/emprestimos.transicoes.servico.js` | máquina de estados |
| `src/services/emprestimos.disponibilidade.servico.js` | RN04 |
| `src/repositories/itens.repositorio.js` | catálogo, disponibilidade, próxima data |
| `src/repositories/emprestimos.repositorio.js` | empréstimos, atrasos, view |
| `src/repositories/notificacoes.repositorio.js` | avisos |
| `src/repositories/painel.repositorio.js` | indicadores |
| `src/repositories/itens-publico.repositorio.js` | vitrine minimizada |
| `db/schema.sql` | modelo completo |
| `db/seed.sql` | demonstração idempotente |
| `tests/*.test.js` | 24 testes de integração |
| `tools/benchmark.mjs` | RNF01 |
| `tools/contraste.mjs` | RNF07 |

---

# Apêndice B — Como rodar e inspecionar

```bash
npm install
cp .env.example .env          # preencha DATABASE_URL e SEGREDO_SESSAO
npm run db:init               # cria banco, schema, seed e fuso
npm start                     # http://localhost:3000
npm test                      # 24 testes
npm run benchmark             # p50/p95/p99
npm run test:contrast         # 17 pares WCAG
```

Inspeções úteis:

```bash
# ver a disponibilidade calculada de um item
curl -b cookies.txt "http://localhost:3000/api/itens/1/disponibilidade?inicio=2026-12-01&fim=2026-12-08"

# ver a fila como admin
curl -b cookies.txt "http://localhost:3000/api/emprestimos?status=SOLICITADO"

# conferir o schema aplicado
psql "$DATABASE_URL" -c '\d+ emprestimos'
```

---

# Apêndice C — Explicar o sistema em 3 minutos

**0:00 — O problema.** "O laboratório empresta componentes, mas o controle é informal. O sistema responde: o item existe, onde está e está livre no período que eu preciso."

**0:30 — A arquitetura.** "Express em cinco camadas: rota, middleware, controlador, serviço, repositório. Cada regra tem um lugar."

**1:00 — O banco.** "Seis tabelas. O empréstimo é o centro. Atraso e disponibilidade não são colunas: são calculados, para não ficarem errados."

**1:30 — A regra central.** "Disponibilidade é sobre intervalo, não sobre agora. Dois períodos se sobrepõem quando o início de um é anterior ao fim do outro e o fim é posterior ao início do outro. Comparação estrita para que períodos encostados não briguem."

**2:00 — A máquina de estados.** "Solicitado, aprovado, retirado, devolvido, com recusa e cancelamento. Uma tabela de transições decide o que é válido."

**2:30 — A segurança.** "Senha com bcrypt, sessão no PostgreSQL, cookie HttpOnly/Secure/SameSite, SQL parametrizado e autorização no servidor. A tela esconde, mas quem barra é o middleware."

**2:50 — O limite.** "Sei o que não está pronto: rate limit, regeneração de sessão e atomicidade entre status e notificação. São as próximas correções."

---

# Autoavaliação

Responda em voz alta, sem olhar:

1. Qual a diferença entre 401, 403, 409 e 422? Dê um exemplo de cada no projeto.
2. Por que existem `data_inicio_prevista` e `data_retirada`?
3. Por que a comparação da RN04 é estrita?
4. O que significa `COALESCE(data_retirada, data_inicio_prevista)`?
5. Por que "disponíveis agora" pode ser 5 e o pedido ainda ser recusado?
6. O que acontece se o banco cair entre a mudança de status e a notificação?
7. Por que a sessão fica no PostgreSQL e não na memória?
8. O que o `trust proxy` resolve?
9. Por que a vitrine usa um repositório separado?
10. Qual a diferença entre esconder um botão e autorizar uma ação?

Se você respondeu as dez sem consultar, está pronto para a defesa. Se travou em alguma, volte ao nível correspondente — o número da pergunta indica onde procurar.

---

**Anterior:** [Manual do usuário](01-manual-do-usuario.md) · **Próximo:** [Exercícios](03-exercicios.md)
