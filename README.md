# EmprestaLab

Sistema web de gestão de empréstimos de componentes e equipamentos de laboratório do ICET/UFAM. Responde a três perguntas que hoje só se resolvem informalmente: **o item existe? onde está? está disponível no período que eu preciso?**

Trabalho final da disciplina de Programação Web — Prof. Antônio Alberto

**Kaic Fernandes Tavares (22351495)**

Repositório: <https://github.com/KaicFTavares/emprestalab>

## Visão geral

O EmprestaLab possui:

- vitrine pública do catálogo, sem login;
- login por CPF, logout e sessão persistida no PostgreSQL;
- catálogo autenticado com busca, filtros e paginação;
- disponibilidade calculada por período, linha do tempo e próxima data livre;
- fluxo de solicitação, aprovação, recusa, retirada, devolução e cancelamento;
- bloqueio de novas solicitações para aluno em atraso;
- notificações internas com polling de 30 segundos;
- administração de itens e categorias;
- painel com indicadores, itens mais usados e lista de atrasos;
- etiqueta QR exclusiva do perfil administrador;
- testes de integração, benchmark e verificação de contraste.

## Stack

| Camada | Tecnologia |
|---|---|
| Front-end | HTML5 semântico, CSS3 com design system próprio, tipografia Inter auto-hospedada e JavaScript ES6 com Fetch API |
| Back-end | Node.js 20+ com Express 4 |
| Banco | PostgreSQL 16 com driver `pg` |
| Autenticação | `express-session` + `connect-pg-simple` + `bcryptjs` |
| Testes | `node:test` + `supertest` |
| Medição | script automatizado com percentis p50/p95/p99 |

Não há framework de front-end, ORM, upload de arquivos ou serviço externo. O JavaScript conversa diretamente com o DOM e com a API, conforme a disciplina.

## Arquitetura

```text
Navegador (HTML/CSS/JavaScript)
            │ HTTP/JSON
            ▼
Routes → Middlewares → Controllers → Services → Repositories → PostgreSQL
```

A regra de dependência é sempre `routes → controllers → services → repositories → banco`. Regras de negócio ficam nos services; SQL parametrizado fica nos repositories; controllers apenas traduzem HTTP.

## Estrutura

```text
emprestalab/
├── db/
│   ├── schema.sql                 tabelas, restrições, índices e view
│   └── seed.sql                   dados de demonstração relativos a CURRENT_DATE
├── docs/
│   ├── 00-descoberta.md           problema, personas, alternativas e decisões
│   ├── 01-proposta.md             proposta aprovada
│   ├── 01-proposta-emprestalab.pdf
│   ├── 02-requisitos.md           RN, RF, RNF, casos de uso e rastreabilidade
│   ├── 03-api.md                  contrato atual da API
│   ├── 04-adrs.md                 decisões de arquitetura
│   ├── 05-matriz-de-testes.md     cobertura e evidências de verificação
│   ├── 06-relatorio-tecnico.md    relatório técnico em ABNT
│   ├── 06-relatorio-tecnico.pdf   relatório final paginado
│   ├── 06-relatorio-tecnico.docx  relatório final editável
│   ├── 07-roteiro-defesa.md       roteiro de defesa e arguição
│   ├── 08-manual-de-usuario.md    manual de uso e funcionamento do sistema
│   ├── benchmark-rnf01.md         relatório reproduzível de desempenho
│   └── img/                       DER, modelo relacional e arquitetura
├── public/
│   ├── *.html                     sete páginas separadas por fluxo
│   ├── css/                       design system dividido por responsabilidade
│   ├── fonts/                     Inter em WOFF2, servida pelo próprio projeto
│   └── js/                        módulos próprios do navegador
├── api/
│   └── index.js                   entrada serverless da Vercel
├── vercel.json                    rotas e empacotamento da publicação
├── scripts/
│   ├── init-db.js                 banco de demonstração
│   └── init-test-db.js            banco de teste estável
├── src/
│   ├── config/                    ambiente, pool PostgreSQL e sessão
│   ├── controllers/               tradução entre HTTP e serviços
│   ├── middlewares/               autenticação, autorização e erros
│   ├── repositories/              SQL parametrizado
│   ├── routes/                    mapa das rotas da API
│   ├── services/                  regras de negócio
│   ├── utils/                     validação, erros e paginação
│   ├── app.js                     montagem do Express
│   └── server.js                  inicialização e encerramento ordenado
├── tests/                         24 testes de integração
└── tools/
    ├── benchmark.mjs              medição do RNF01
    ├── benchmark-relatorio.mjs    geração do relatório de benchmark
    ├── contraste.mjs              contraste WCAG 2.1 AA
    ├── abnt.py                    conversão Markdown → DOCX/PDF em ABNT
    ├── diagramas.py               geração dos diagramas
    ├── gerar-diagramas.mjs        diagramas SVG do material de estudo
    └── gerar-pdf-estudo.py        PDF do material de estudo
```

O `db/schema.sql` contém o modelo relacional completo e é o artefato de banco exigido pela rubrica.

## Requisitos

- Node.js 20 ou superior;
- PostgreSQL 16, local na porta 5432;
- npm 10 ou superior, incluído com o Node.js.

## Instalação

### 1. Preparar o PostgreSQL

Ubuntu/Debian:

```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';"
```

### 2. Instalar as dependências e configurar o ambiente

```bash
cd emprestalab
npm install
cp .env.example .env
```

Edite `.env`:

```ini
DATABASE_URL=postgres://postgres:postgres@localhost:5432/emprestalab
SEGREDO_SESSAO=<valor aleatório>
PORT=3000
NODE_ENV=development
```

Gere um segredo com:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

O arquivo `.env` está no `.gitignore` e não deve ser publicado.

### 3. Criar e carregar o banco

```bash
npm run db:init
```

O script cria `emprestalab` quando necessário, aplica `db/schema.sql` e `db/seed.sql` e ajusta o fuso do banco para `America/Manaus`.

Para restaurar a demonstração antes da apresentação:

```bash
npm run db:reset
```

O `db:reset` é destrutivo e só aceita os bancos locais `emprestalab` ou com sufixo `_demo`. O seed é idempotente e usa `CURRENT_DATE`, portanto os exemplos continuam coerentes na data da apresentação.

### 4. Executar

```bash
npm start      # servidor local
npm run dev    # servidor com recarga ao salvar
```

Acesse <http://localhost:3000>.

## Contas de demonstração

| Perfil | CPF | Senha |
|---|---|---|
| Administrador | `529.483.716-19` | `Admin@2026` |
| Aluno | `184.726.395-09` | `Aluno@2026` |
| Aluno | `736.159.482-46` | `Aluno@2026` |

As contas são provisionadas pela coordenação (ou pelo `seed.sql`); a interface não oferece autocadastro. O CPF identifica o aluno no acesso.

O seed inclui item sem unidades, solicitação pendente, empréstimo em uso, empréstimo atrasado e histórico de devolução.

## Verificação

### Testes automatizados

```bash
npm test
```

Resultado da última execução: **24 testes, 24 aprovados, 0 falhas**.

A suíte cria um banco temporário `emprestalab_test_<pid>` e o remove ao final. Ela nunca opera no banco `emprestalab`: o nome é validado e uma guarda consulta `current_database()` antes de qualquer `TRUNCATE`.

Para deixar um banco de teste estável disponível para inspeção manual:

```bash
npm run db:test:init
```

### Benchmark — RNF01

```bash
npm run benchmark
```

Metodologia: 500 itens, 50 combinações de filtros, 20 aquecimentos e 200 medições. O script informa p50, p95 e p99 e grava `docs/benchmark-rnf01.md`. A última medição local aprovou a meta de p95 < 500 ms; o relatório registra a limitação de não representar produção em nuvem.

### Contraste — RNF07

```bash
npm run test:contrast
```

Verifica os pares de texto e fundo contra WCAG 2.1 AA. Resultado da última execução: **17/17 pares aprovados**.

A matriz completa está em [`docs/05-matriz-de-testes.md`](docs/05-matriz-de-testes.md).

## Scripts

| Comando | Função |
|---|---|
| `npm start` | inicia o servidor |
| `npm run dev` | inicia com recarga automática |
| `npm run db:init` | cria o banco e completa o seed sem apagar dados existentes |
| `npm run db:reset` | restaura o baseline local de demonstração (comando destrutivo) |
| `npm run db:test:init` | cria/recarrega `emprestalab_test` |
| `npm test` | executa a suíte de integração |
| `npm run benchmark` | mede a latência do catálogo |
| `npm run test:contrast` | verifica contraste WCAG |

## Páginas e permissões

| Página | Visitante | Aluno | Administrador |
|---|:---:|:---:|:---:|
| `index.html` | ✓ | ✓ | ✓ |
| `login.html` | ✓ | ✓ | ✓ |
| `catalogo.html` | — | ✓ | ✓ |
| `item.html?id=` | — | ✓ | ✓ |
| `meus-emprestimos.html` | — | ✓ | ✓ |
| `admin.html` | — | — | ✓ |
| `painel.html` | — | — | ✓ |

A interface esconde ações conforme o perfil, mas a autorização real é sempre repetida no servidor por `exigirLogin` e `exigirAdmin`.

## API

A especificação completa está em [`docs/03-api.md`](docs/03-api.md). O endpoint raiz `GET /api` identifica a aplicação. Todas as rotas de escrita usam JSON; o QR code retorna PNG.

Exemplo:

```bash
curl -c /tmp/emprestalab.cookies \
  -H 'Content-Type: application/json' \
  -d '{"cpf":"529.483.716-19","senha":"Admin@2026"}' \
  http://localhost:3000/api/auth/login

curl -b /tmp/emprestalab.cookies \
  http://localhost:3000/api/painel/resumo
```

## Decisões de arquitetura

As decisões e alternativas descartadas estão registradas em [`docs/04-adrs.md`](docs/04-adrs.md). Os pontos centrais são:

- `data_inicio_prevista` separa a reserva da retirada efetiva;
- intervalos semiabertos implementam a RN04;
- sessões ficam no PostgreSQL;
- páginas separadas evitam o estado global de uma SPA;
- regras de negócio ficam nos services;
- Node.js e PostgreSQL usam `America/Manaus`;
- testes e benchmark usam banco temporário isolado;
- front-end e CSS foram modularizados por responsabilidade.

## Documentação

Índice completo: [`docs/README.md`](docs/README.md).

- [Descoberta do problema](docs/00-descoberta.md)
- [Proposta aprovada](docs/01-proposta.md) · [PDF em ABNT](docs/01-proposta-emprestalab.pdf)
- [Requisitos e rastreabilidade](docs/02-requisitos.md)
- [Especificação da API](docs/03-api.md)
- [ADRs](docs/04-adrs.md)
- [Matriz de testes](docs/05-matriz-de-testes.md)
- [Benchmark do RNF01](docs/benchmark-rnf01.md)
- [Relatório técnico](docs/06-relatorio-tecnico.md) · [PDF](docs/06-relatorio-tecnico.pdf) · [DOCX](docs/06-relatorio-tecnico.docx)
- [Roteiro de defesa](docs/07-roteiro-defesa.md)
- [Manual de usuário](docs/08-manual-de-usuario.md)

## Material de estudo

Material complementar para aprender o sistema e defender o trabalho, com capturas reais, diagramas, exercícios e perguntas de banca:

- [PDF completo — 108 páginas](docs/estudo/EmprestaLab-material-de-estudo.pdf)
- [Índice e plano de estudo](docs/estudo/README.md)
- [Manual do usuário — aluno e administrador](docs/estudo/01-manual-do-usuario.md)
- [Manual técnico — o sistema por dentro](docs/estudo/02-manual-tecnico.md)
- [40 exercícios com resposta comentada](docs/estudo/03-exercicios.md)
- [34 perguntas da banca](docs/estudo/04-perguntas-da-banca.md)

## Publicação (GitHub + Vercel)

O projeto usa commits pequenos por responsabilidade. Antes de publicar:

```bash
git status
git log --oneline --decorate --graph
```

Crie um repositório vazio no GitHub, adicione o remoto e publique:

```bash
git remote add origin https://github.com/KaicFTavares/emprestalab.git
git push -u origin master
```

Não publique `.env`, credenciais reais ou dados pessoais. O `schema.sql`, o `seed.sql`, o README, os diagramas, a matriz de testes e o histórico de commits são parte da entrega.

### Vercel

O arquivo `vercel.json` encaminha páginas e API para `api/index.js`, que exporta
o mesmo app Express usado localmente. Como o Express serve `public/`, a
publicação mantém HTML, CSS, JavaScript, fontes e imagens no mesmo domínio.

O banco continua sendo **PostgreSQL**, como exige a disciplina. O que muda é
onde ele roda: a Vercel é serverless e não hospeda um PostgreSQL local, então a
aplicação se conecta a um PostgreSQL gerenciado na nuvem. O Neon, usado aqui, é
exatamente isso — PostgreSQL 18 com SSL. O driver (`pg`), o `schema.sql`, o
`seed.sql` e todas as consultas são os mesmos do ambiente local.

Depois de instalar a integração do Neon no projeto da Vercel, a variável
`DATABASE_URL` é criada automaticamente em Production, Preview e Development.
Aplique o schema e o seed nesse banco:

```bash
vercel env pull .env.local
DATABASE_URL="$(grep '^DATABASE_URL=' .env.local | cut -d= -f2- | tr -d '\"')" npm run db:init
```

Cadastre também o segredo da sessão (a Vercel define `NODE_ENV=production`
sozinha; não é preciso criá-la à mão):

| Variável | Valor |
|---|---|
| `DATABASE_URL` | criada pela integração do Neon, com SSL |
| `SEGREDO_SESSAO` | valor aleatório de 64 caracteres hexadecimais |

Gere o segredo com:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

```bash
printf '%s' "$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" \
  | npx vercel env add SEGREDO_SESSAO production
```

O preset de framework pode ficar em **Other**. O `vercel.json` já define a
função serverless e inclui `public/` no pacote.

Para publicar pela CLI:

```bash
npx vercel          # primeiro deploy e vínculo do projeto
npx vercel --prod   # deploy de produção
```

O app roda atrás do proxy da Vercel, por isso `src/app.js` chama
`app.set('trust proxy', 1)`. Sem isso o Express não enxerga a conexão como
HTTPS, recusa gravar o cookie `secure` e o login parece funcionar (HTTP 200)
mas o usuário volta deslogado na requisição seguinte.

**Publicado em:** <https://emprestalab-dun.vercel.app>

## Status

| Bloco | Situação |
|---|---|
| Descoberta, proposta e requisitos | concluído |
| Banco, seed e autenticação | concluído |
| API de itens, categorias e empréstimos | concluído |
| Front-end dos sete fluxos | concluído |
| Administração, painel, vitrine, QR e notificações | concluído |
| Testes automatizados e banco isolado | concluído |
| Benchmark e contraste | concluído |
| Tipografia própria e layout responsivo | concluído |
| Configuração de publicação (GitHub + Vercel) | concluído |
| Deploy de produção com PostgreSQL gerenciado (Neon) | concluído |
| Relatório técnico e roteiro de defesa | concluído |

## Licença

Uso acadêmico — ISC.
