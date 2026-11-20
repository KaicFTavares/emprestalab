# EmprestaLab

Sistema web de gestão de empréstimos de componentes e equipamentos de laboratório do
ICET/UFAM. Responde a três perguntas que hoje só se resolvem informalmente: **o item
existe? onde está? está disponível no período que eu preciso?**

Trabalho final da disciplina de Programação Web — Prof. Antônio Alberto —
Kaic Fernandes Tavares (22351495).

## Stack

| Camada | Tecnologia |
|---|---|
| Front-end | HTML5 semântico, CSS3 (design system próprio) e JavaScript ES6 com Fetch API |
| Back-end | Node.js 20+ com Express 4 |
| Banco | PostgreSQL 16 com driver `pg` |
| Autenticação | `express-session` com sessões no PostgreSQL + `bcrypt` |
| Testes | `node:test` + `supertest` |

## Estrutura

```
emprestalab/
├── db/
│   ├── schema.sql              tabelas, restrições, índices e view de empréstimos
│   └── seed.sql                dados de exemplo (idempotente)
├── docs/
│   ├── 00-descoberta.md        problema, personas, concorrência e decisões
│   ├── 01-proposta.md          proposta aprovada (fonte do PDF ABNT)
│   ├── 02-requisitos.md        RF, RNF, regras de negócio e casos de uso
│   ├── 03-api.md               especificação das rotas
│   ├── 04-adrs.md              decisões de arquitetura registradas
│   └── img/                    diagramas (DER, modelo relacional, arquitetura)
├── public/                     HTML, CSS e JavaScript do cliente
├── scripts/
│   └── init-db.js              cria o banco e aplica schema + seed
├── src/
│   ├── config/                 ambiente, pool de conexões e sessão
│   ├── controllers/            recebem a requisição e devolvem a resposta
│   ├── middlewares/             autenticação, autorização e tratamento de erros
│   ├── repositories/           acesso ao banco (SQL parametrizado)
│   ├── routes/                 mapa de rotas da API
│   ├── services/               regras de negócio
│   ├── utils/                  validação e erros
│   ├── app.js                  montagem do Express
│   └── server.js               inicialização e encerramento ordenado
└── tests/                      testes de integração
```

A regra de dependência é sempre a mesma: `routes → controllers → services →
repositories → banco`. Nenhuma camada de cima é importada por uma de baixo.

## Requisitos

- Node.js 20 ou superior
- PostgreSQL 16 (serviço local na porta 5432)

## Instalação

### 1. Instalar o PostgreSQL (Ubuntu/Debian)

```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';"
```

Confirme com `psql --version` e `systemctl is-active postgresql`.

### 2. Instalar as dependências e configurar o ambiente

```bash
npm install
cp .env.example .env
```

Edite o `.env` e ajuste:

```ini
DATABASE_URL=postgres://postgres:postgres@localhost:5432/emprestalab
SEGREDO_SESSAO=<valor aleatório gerado no passo abaixo>
PORT=3000
NODE_ENV=development
```

Gere o segredo com:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Criar o banco, aplicar o esquema e carregar os dados de exemplo

```bash
npm run db:init
```

O script cria o banco `emprestalab` se ele não existir, aplica `db/schema.sql` e
`db/seed.sql` na mesma `DATABASE_URL` usada pela aplicação.

Para aplicar manualmente:

```bash
createdb emprestalab
psql -d emprestalab -f db/schema.sql
psql -d emprestalab -f db/seed.sql
```

### 4. Executar

```bash
npm start      # produção local
npm run dev    # recarrega ao salvar arquivos
```

Acesse <http://localhost:3000>.

## Contas de demonstração

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | `admin@emprestalab.test` | `Admin@2026` |
| Aluno | `ana@emprestalab.test` | `Aluno@2026` |
| Aluno | `carlos@emprestalab.test` | `Aluno@2026` |

Os dados de exemplo incluem um empréstimo atrasado, um no prazo, uma solicitação
pendente e uma devolução no histórico, com datas relativas ao dia da execução — a
demonstração funciona em qualquer data.

## Scripts

| Comando | Função |
|---|---|
| `npm start` | inicia o servidor |
| `npm run dev` | inicia com recarga automática |
| `npm run db:init` | cria o banco e aplica `schema.sql` + `seed.sql` |
| `npm test` | executa os testes de integração |

## Documentação

- [Descoberta do problema](docs/00-descoberta.md)
- [Proposta aprovada](docs/01-proposta.md) · [PDF em ABNT](docs/01-proposta-emprestalab.pdf)
- [Requisitos, regras de negócio e casos de uso](docs/02-requisitos.md)
- [Especificação da API](docs/03-api.md)
- [Decisões de arquitetura (ADRs)](docs/04-adrs.md)

## Status

| Bloco | Situação |
|---|---|
| Requisitos e especificação da API | concluído |
| Banco de dados e autenticação | concluído |
| Catálogo de itens e categorias | em andamento |
| Fluxo de empréstimos | pendente |
| Painel, notificações, vitrine e QR code | pendente |
| Testes, relatório e apresentação | pendente |

## Licença

Uso acadêmico — ISC.
