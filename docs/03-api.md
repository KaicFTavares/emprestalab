# 03 — Especificação da API

**Base:** `http://localhost:3000/api`

**Formato:** JSON em requisição e resposta (`Content-Type: application/json`), exceto o código QR, que retorna PNG.
**Autenticação:** cookie de sessão `emprestalab.sid`, emitido no login ou no cadastro. O cookie é `httpOnly`, usa `SameSite=Lax` e dura oito horas.

Este documento descreve o contrato efetivamente implementado. A fonte dos requisitos e das regras de negócio é `docs/02-requisitos.md`.

## 1. Convenções

### 1.1 Respostas de sucesso

| Situação | Código | Corpo |
|---|---:|---|
| Sucesso com dados | 200 | `{ "dados": ... }` |
| Sucesso com lista paginada | 200 | `{ "dados": [...], "paginacao": {...} }` |
| Recurso criado | 201 | `{ "dados": {...} }` |
| Sem conteúdo | 204 | vazio |

A paginação usa o formato:

```json
{
  "pagina": 1,
  "por_pagina": 12,
  "total": 37,
  "total_paginas": 4
}
```

O tamanho da página é 12 por padrão e nunca ultrapassa 50 registros.

### 1.2 Respostas de erro

| Situação | Código | Corpo |
|---|---:|---|
| Entrada inválida | 400 | `{ "erro": "mensagem", "detalhe": { "campos": ["campo"] } }` |
| Credenciais inválidas ou sessão ausente | 401 | `{ "erro": "mensagem" }` |
| Perfil sem permissão | 403 | `{ "erro": "mensagem" }` |
| Recurso inexistente | 404 | `{ "erro": "mensagem" }` |
| JSON malformado | 400 | `{ "erro": "mensagem" }` |
| Data ou período inválido | 422 | `{ "erro": "mensagem", "detalhe": { "campos": [...] } }` |
| Conflito com dado existente ou regra de negócio | 409 | `{ "erro": "mensagem", "detalhe": {...} }` |
| Falha interna | 500 | `{ "erro": "mensagem" }` |

O campo `detalhe` só aparece quando há informação estruturada útil, como os campos que precisam ser corrigidos, a próxima data livre ou os empréstimos em atraso. As mensagens de erro indicam a causa e a ação esperada (RNF05).

## 2. Autenticação

| Método | Rota | Acesso | Corpo | Resposta |
|---|---|---|---|---|
| POST | `/auth/cadastro` | público | `{ nome, cpf, senha }` | 201 `{dados:{usuario}}` + cookie |
| POST | `/auth/login` | público | `{ cpf, senha }` | 200 `{dados:{usuario}}` + cookie |
| POST | `/auth/logout` | autenticado | — | 204 |
| GET | `/auth/eu` | autenticado | — | 200 `{dados:{usuario}}` |

O cadastro cria um usuário com perfil `ALUNO` e já abre a sessão. A interface pública oferece apenas login: o endpoint de cadastro é mantido para os testes de integração e para provisionamento controlado, não para autocadastro. O perfil administrativo é criado pelo `seed.sql`. A senha exige ao menos oito caracteres, uma letra e um número; o armazenamento usa bcrypt com custo 10. O identificador de acesso é o **CPF**, como no RU Digital: ele é guardado só com os 11 dígitos (pontos e traço são removidos), tem o dígito verificador conferido pelo algoritmo módulo 11 antes de chegar ao banco e deve ser único.

Exemplo do usuário retornado:

```json
{
  "dados": {
    "usuario": {
      "id": 1,
      "nome": "Antônio Alberto",
      "cpf": "52948371619",
      "perfil": "ADMIN"
    }
  }
}
```

## 3. Categorias

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/categorias` | autenticado | Lista categorias com `total_itens` ativos |
| POST | `/categorias` | admin | Cria categoria; nome repetido retorna 409 |
| PUT | `/categorias/:id` | admin | Atualiza `nome` e `descricao` |
| DELETE | `/categorias/:id` | admin | Remove categoria sem itens vinculados |

A remoção de uma categoria com itens — inclusive desativados — retorna 409 para preservar a integridade do histórico.

## 4. Itens

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/itens` | autenticado | Busca e filtros paginados |
| GET | `/itens/localizacoes` | autenticado | Lista as localizações distintas |
| GET | `/itens/:id` | autenticado | Detalhe, disponibilidade e períodos ocupados |
| GET | `/itens/:id/disponibilidade` | autenticado | Disponibilidade em um período e próxima data livre |
| GET | `/itens/:id/qrcode` | **admin** | PNG 300×300 com a URL da página do item |
| POST | `/itens` | admin | Cria item |
| PUT | `/itens/:id` | admin | Atualiza item |
| DELETE | `/itens/:id` | admin | Desativação lógica (RN08) |

A rota literal `/localizacoes` é declarada antes de `/:id` para não ser interpretada como identificador.

### 4.1 `GET /itens`

**Query:** `busca`, `categoria_id`, `localizacao`, `disponivel` (`true` ou `false`), `pagina` e `por_pagina`.

```json
{
  "dados": [
    {
      "id": 12,
      "nome": "Sensor DHT11",
      "descricao": "Sensor de temperatura e umidade",
      "categoria_id": 1,
      "categoria": "Sensores",
      "localizacao": "Lab. de Robótica",
      "quantidade_total": 4,
      "estado": "BOM",
      "ativo": true,
      "disponiveis_agora": 3
    }
  ],
  "paginacao": {
    "pagina": 1,
    "por_pagina": 12,
    "total": 37,
    "total_paginas": 4
  }
}
```

`disponiveis_agora` é calculado: quantidade total menos os empréstimos `APROVADO` ou `RETIRADO` cujo período contém a data corrente. Não é uma coluna armazenada.

### 4.2 `GET /itens/:id`

```json
{
  "dados": {
    "id": 12,
    "nome": "Sensor DHT11",
    "descricao": "Sensor de temperatura e umidade",
    "categoria_id": 1,
    "categoria": "Sensores",
    "localizacao": "Lab. de Robótica",
    "quantidade_total": 4,
    "estado": "BOM",
    "ativo": true,
    "disponiveis_agora": 3,
    "periodos_ocupados": [
      { "inicio": "2026-11-22", "fim": "2026-11-29", "unidades": 1 }
    ],
    "permitir_solicitacao": true,
    "motivo_bloqueio": null
  }
}
```

`periodos_ocupados` alimenta a linha do tempo (RF16). `permitir_solicitacao` e `motivo_bloqueio` traduzem bloqueios gerais do item, como item desativado, quantidade zero ou todas as unidades emprestadas.

### 4.3 `GET /itens/:id/disponibilidade`

**Query:** `inicio=YYYY-MM-DD&fim=YYYY-MM-DD`. O fim deve ser posterior ao início.

```json
{
  "dados": {
    "item_id": 12,
    "item": "Sensor DHT11",
    "inicio": "2026-11-22",
    "fim": "2026-11-29",
    "quantidade_total": 4,
    "comprometidas": 4,
    "disponiveis": 0,
    "proxima_data_livre": "2026-11-30"
  }
}
```

A sobreposição usa intervalos semiabertos `[inicio, fim)`: um período que termina no dia 22 não conflita com outro que começa no dia 22. Essa é a implementação da RN04.

### 4.4 `GET /itens/:id/qrcode`

- Acesso restrito ao perfil `ADMIN` (RF17 e RN03).
- Perfil `ALUNO` recebe 403.
- Retorna `Content-Type: image/png` e uma imagem de 300×300 pixels.
- A URL codificada usa o host da requisição e aponta para `/item.html?id=<id>`.

## 5. Empréstimos

| Método | Rota | Acesso | Corpo | Efeito |
|---|---|---|---|---|
| POST | `/emprestimos` | autenticado | `{item_id, data_inicio_prevista}` | Cria `SOLICITADO` |
| GET | `/emprestimos/meus` | autenticado | — | Histórico do próprio usuário |
| GET | `/emprestimos` | admin | `?status=&pagina=&por_pagina=` | Fila geral paginada |
| PATCH | `/emprestimos/:id/aprovar` | admin | — | `SOLICITADO → APROVADO` |
| PATCH | `/emprestimos/:id/recusar` | admin | `{motivo}` | `SOLICITADO → RECUSADO` |
| PATCH | `/emprestimos/:id/retirar` | admin | — | `APROVADO → RETIRADO` |
| PATCH | `/emprestimos/:id/devolver` | admin | `{estado, observacao}` | `RETIRADO → DEVOLVIDO` |
| PATCH | `/emprestimos/:id/cancelar` | dono ou admin | — | `SOLICITADO/APROVADO → CANCELADO` |

### 5.1 Máquina de estados

```text
                 +--------(cancelar, dono/admin)--------+
                 |                                      |
SOLICITADO --aprovar--> APROVADO --retirar--> RETIRADO --devolver--> DEVOLVIDO
     |                       |
     +--recusar--> RECUSADO  +--cancelar--> CANCELADO
```

Uma transição fora desse grafo retorna 409 e informa o status atual e os status aceitos.

### 5.2 `POST /emprestimos`

As validações são executadas nesta ordem:

1. `item_id` é um inteiro positivo — 400.
2. `data_inicio_prevista` é uma data ISO válida — 422.
3. a data de retirada não é anterior a hoje — 422.
4. o item existe, está ativo e possui unidades — 404 ou 409.
5. o usuário não tem empréstimo `RETIRADO` vencido — 409 (RN06).
6. o usuário não tem solicitação `SOLICITADO` ou `APROVADO` do mesmo item — 409 (RN11).
7. há unidade livre em `[inicio, inicio + 7 dias)` — 409 (RN04).

Resposta 201:

```json
{
  "dados": {
    "id": 88,
    "usuario_id": 2,
    "item_id": 12,
    "aprovador_id": null,
    "status": "SOLICITADO",
    "data_solicitacao": "2026-11-21",
    "data_inicio_prevista": "2026-11-25",
    "data_retirada": null,
    "data_prevista": "2026-12-02",
    "data_devolucao": null,
    "estado_devolucao": null,
    "observacao": null,
    "item_nome": "Sensor DHT11",
    "localizacao": "Lab. de Robótica",
    "usuario_nome": "Ana Beatriz Souza"
  }
}
```

### 5.3 `GET /emprestimos/meus` e `GET /emprestimos`

As duas rotas usam a view `vw_emprestimos` e devolvem os mesmos campos para cada empréstimo:

```json
{
  "dados": [
    {
      "id": 88,
      "status": "RETIRADO",
      "data_solicitacao": "2026-11-20",
      "data_inicio_prevista": "2026-11-21",
      "data_retirada": "2026-11-21",
      "data_prevista": "2026-11-28",
      "data_devolucao": null,
      "observacao": null,
      "estado_devolucao": null,
      "usuario_id": 2,
      "usuario_nome": "Ana Beatriz Souza",
      "item_id": 12,
      "item_nome": "Sensor DHT11",
      "localizacao": "Lab. de Robótica",
      "categoria_nome": "Sensores",
      "atrasado": false,
      "dias_restantes": 7
    }
  ]
}
```

`atrasado` e `dias_restantes` são calculados na view. O histórico do aluno não é paginado; a fila administrativa é paginada e aceita `status` como filtro.

## 6. Painel administrativo

A API do painel é composta: uma única requisição executa, em paralelo, as quatro consultas necessárias à interface.

| Método | Rota | Acesso | Resposta |
|---|---|---|---|
| GET | `/painel/resumo` | admin | `{dados:{resumo, mais_usados, por_localizacao, emprestimos_atrasados}}` |

Exemplo abreviado:

```json
{
  "dados": {
    "resumo": {
      "ativos": 3,
      "atrasados": 1,
      "solicitacoes_pendentes": 1,
      "itens_cadastrados": 17,
      "categorias": 6,
      "alunos": 3,
      "devolvidos_no_mes": 0
    },
    "mais_usados": [
      { "id": 1, "nome": "Sensor DHT11", "localizacao": "Lab. de Robótica", "emprestimos": 2 }
    ],
    "por_localizacao": [
      { "localizacao": "Lab. de Robótica", "emprestimos": 2, "em_uso": 1 }
    ],
    "emprestimos_atrasados": [
      {
        "id": 5,
        "usuario_nome": "Carlos Eduardo Lima",
        "usuario_cpf": "73615948246",
        "item_nome": "Multímetro digital",
        "localizacao": "Lab. de Eletrônica",
        "data_prevista": "2026-11-16",
        "dias_atraso": 5
      }
    ]
  }
}
```

Não existem as rotas separadas `/painel/mais-usados` e `/painel/por-localizacao`; a implementação atual usa somente `/painel/resumo`.

## 7. Notificações

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/notificacoes` | autenticado | Últimas 20 + contador `nao_lidas` |
| PATCH | `/notificacoes/:id/lida` | dono | Marca uma notificação como lida |
| PATCH | `/notificacoes/lidas` | autenticado | Marca todas as não lidas do usuário |

Formato da listagem:

```json
{
  "dados": [
    {
      "id": 15,
      "emprestimo_id": 88,
      "tipo": "APROVACAO",
      "mensagem": "Sua solicitação do item Sensor DHT11 foi aprovada.",
      "lida": false,
      "criado_em": "2026-11-21T08:30:00.000Z"
    }
  ],
  "nao_lidas": 1
}
```

Tipos implementados: `SOLICITACAO`, `APROVACAO`, `RECUSA`, `RETIRADA`, `ATRASO`, `DEVOLUCAO` e `CANCELAMENTO`.

A listagem verifica atrasos antes de consultar as notificações. A criação do aviso `ATRASO` é idempotente: só é feita para empréstimos vencidos que ainda não tenham um aviso desse tipo, evitando duplicidade quando a página é aberta várias vezes.

## 8. Vitrine pública

| Método | Rota | Acesso | Query | Descrição |
|---|---|---|---|---|
| GET | `/publico/itens` | público | `busca`, `categoria`, `localizacao`, `pagina`, `por_pagina` | Lista o catálogo sem login |
| GET | `/publico/categorias` | público | — | Categorias e quantidade de itens ativos |

O item público contém somente `id`, `nome`, `descricao`, `categoria`, `localizacao`, `quantidade_total` e `disponiveis_agora`. Não são expostos nomes de alunos, CPFs, datas de empréstimo ou histórico. A minimização segue o princípio da necessidade, previsto no art. 6º, III, da LGPD.

## 9. Mapa de páginas do front-end

| Arquivo | Acesso | Função |
|---|---|---|
| `public/index.html` | público | Vitrine e entrada para login |
| `public/login.html` | público | Login com CPF |
| `public/catalogo.html` | aluno/admin | Busca, filtros, paginação e cartões de item |
| `public/item.html?id=` | aluno/admin | Detalhe, linha do tempo, solicitação e QR administrativo |
| `public/meus-emprestimos.html` | aluno/admin | Situação, cancelamento e histórico |
| `public/admin.html` | admin | Fila de solicitações, itens e categorias |
| `public/painel.html` | admin | Indicadores, gráficos e lista de atrasos |

As páginas HTML não contêm regra de negócio nem autorização. Toda decisão é reaplicada no servidor; a interface apenas apresenta o resultado.

## 10. Exemplo rápido com `curl`

```bash
# Login do administrador (o cookie é salvo em /tmp/emprestalab.cookies)
curl -c /tmp/emprestalab.cookies \
  -H 'Content-Type: application/json' \
  -d '{"cpf":"529.483.716-19","senha":"Admin@2026"}' \
  http://localhost:3000/api/auth/login

# Catálogo autenticado
curl -b /tmp/emprestalab.cookies \
  'http://localhost:3000/api/itens?categoria_id=1&por_pagina=12'

# Painel administrativo
curl -b /tmp/emprestalab.cookies \
  http://localhost:3000/api/painel/resumo
```
