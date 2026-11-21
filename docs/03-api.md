# 03 — Especificação da API

Base: `http://localhost:3000/api`
Formato: JSON em requisição e resposta (`Content-Type: application/json`), exceto QR code (PNG).
Autenticação: cookie de sessão (`emprestalab.sid`), emitido no login.

## 1. Convenções de resposta

| Situação | Código | Corpo |
|---|---|---|
| Sucesso com dados | 200 | recurso ou `{ "dados": [...], "paginacao": {...} }` |
| Criação | 201 | `{ "dados": {...} }` |
| Sem conteúdo | 204 | vazio |
| Entrada inválida | 400 / 422 | `{ "erro": "mensagem", "campos": ["email"] }` |
| Não autenticado | 401 | `{ "erro": "Faça login para continuar." }` |
| Sem permissão | 403 | `{ "erro": "Apenas administradores podem executar esta ação." }` |
| Não encontrado | 404 | `{ "erro": "Item não encontrado." }` |
| Conflito de regra de negócio | 409 | `{ "erro": "mensagem", "detalhe": {...} }` |

Toda mensagem de erro segue o padrão **causa + ação** (RNF05), por exemplo:
`"Não há unidade disponível entre 12/03 e 19/03. A próxima data livre é 17/03."`

## 2. Autenticação

| Método | Rota | Acesso | Corpo / Query | Resposta |
|---|---|---|---|---|
| POST | `/auth/cadastro` | público | `{nome, email, senha}` | 201 `{dados:{id,nome,email,perfil}}` |
| POST | `/auth/login` | público | `{email, senha}` | 200 `{dados:{usuario}}` + cookie |
| POST | `/auth/logout` | autenticado | — | 204 |
| GET | `/auth/eu` | autenticado | — | 200 `{dados:{usuario}}` ou 401 |

Regras: senha com no mínimo 8 caracteres, contendo letra e número; e-mail validado por
expressão regular no servidor; hash bcrypt custo 10.

## 3. Categorias

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/categorias` | autenticado | Lista com `total_itens` por categoria |
| POST | `/categorias` | admin | Cria — 409 se nome repetido |
| PUT | `/categorias/:id` | admin | Atualiza nome/descrição |
| DELETE | `/categorias/:id` | admin | Remove — 409 se houver itens vinculados |

## 4. Itens

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/itens` | autenticado | Busca e filtros paginados |
| GET | `/itens/:id` | autenticado | Detalhe + `disponibilidade_agora` + próximos empréstimos |
| GET | `/itens/:id/disponibilidade` | autenticado | `?inicio=YYYY-MM-DD&fim=YYYY-MM-DD` → `{disponiveis, quantidade_total}` |
| GET | `/itens/:id/qrcode` | autenticado | PNG 300×300 com URL da página do item |
| GET | `/itens/localizacoes` | autenticado | Lista distinta de localizações (para o filtro) |
| POST | `/itens` | admin | Cria item |
| PUT | `/itens/:id` | admin | Atualiza item |
| DELETE | `/itens/:id` | admin | Desativação lógica (RN08) |

### 4.1 `GET /itens`

Query: `busca`, `categoria_id`, `localizacao`, `disponivel` (`true`/`false`),
`pagina` (padrão 1), `por_pagina` (padrão 12, máximo 50).

```json
{
  "dados": [
    {
      "id": 12,
      "nome": "Sensor DHT11",
      "descricao": "Sensor de temperatura e umidade",
      "categoria": "Sensores",
      "localizacao": "Lab. de Robótica",
      "quantidade_total": 4,
      "disponiveis_agora": 3,
      "estado": "BOM",
      "ativo": true
    }
  ],
  "paginacao": { "pagina": 1, "por_pagina": 12, "total": 37, "total_paginas": 4 }
}
```

`disponiveis_agora` = total de unidades menos empréstimos com status `APROVADO` ou
`RETIRADO` cujo período contém a data corrente.

### 4.2 `GET /itens/:id` — payload de detalhe

```json
{
  "dados": {
    "id": 12,
    "nome": "Sensor DHT11",
    "quantidade_total": 4,
    "disponiveis_agora": 3,
    "permitir_solicitacao": true,
    "motivo_bloqueio": null,
    "periodos_ocupados": [
      { "inicio": "2026-11-22", "fim": "2026-11-29", "unidades": 1 }
    ]
  }
}
```

`periodos_ocupados` alimenta a linha do tempo (RF16). `motivo_bloqueio` explica ao aluno,
em linguagem natural, por que ele não pode solicitar (RN06, RN09, RN11).

## 5. Empréstimos

| Método | Rota | Acesso | Corpo | Efeito |
|---|---|---|---|---|
| POST | `/emprestimos` | aluno/admin | `{item_id, data_inicio_prevista}` | Cria `SOLICITADO` |
| GET | `/emprestimos/meus` | autenticado | — | Empréstimos do próprio usuário |
| GET | `/emprestimos` | admin | `?status=&pagina=` | Fila geral |
| PATCH | `/emprestimos/:id/aprovar` | admin | — | `SOLICITADO → APROVADO` |
| PATCH | `/emprestimos/:id/recusar` | admin | `{motivo}` | `SOLICITADO → RECUSADO` |
| PATCH | `/emprestimos/:id/retirar` | admin | — | `APROVADO → RETIRADO` + `data_retirada` |
| PATCH | `/emprestimos/:id/devolver` | admin | `{estado, observacao}` | `RETIRADO → DEVOLVIDO` |
| PATCH | `/emprestimos/:id/cancelar` | dono | — | `SOLICITADO/APROVADO → CANCELADO` |

### 5.1 Máquina de estados

```
                 +--------(cancelar, dono)--------+
                 |                                |
SOLICITADO --aprovar--> APROVADO --retirar--> RETIRADO --devolver--> DEVOLVIDO
     |                     |
     +--recusar--> RECUSADO +--cancelar--> CANCELADO
```

Transições fora desse grafo retornam 409 com a transição recusada.

### 5.2 `POST /emprestimos` — validações na ordem

1. `item_id` existe e está ativo → 404 / 409
2. `data_inicio_prevista` é data válida e não anterior a hoje → 422
3. Usuário não possui empréstimo `RETIRADO` vencido → 409 (RN06)
4. Usuário não possui solicitação viva do mesmo item → 409 (RN11)
5. Há unidade livre no período `[inicio, inicio+7)` → 409 (RN04)

Resposta 201:

```json
{
  "dados": {
    "id": 88,
    "item_id": 12,
    "status": "SOLICITADO",
    "data_inicio_prevista": "2026-11-25",
    "data_prevista": "2026-12-02"
  }
}
```

### 5.3 `GET /emprestimos/meus` — item da resposta

```json
{
  "dados": [
    {
      "id": 88,
      "item": "Sensor DHT11",
      "localizacao": "Lab. de Robótica",
      "status": "RETIRADO",
      "data_inicio_prevista": "2026-11-25",
      "data_retirada": "2026-11-25",
      "data_prevista": "2026-12-02",
      "dias_restantes": 4,
      "atrasado": false
    }
  ]
}
```

`atrasado` e `dias_restantes` são calculados no `SELECT` (`CURRENT_DATE - data_prevista`),
nunca armazenados (D6).

## 6. Painel (admin)

| Método | Rota | Resposta |
|---|---|---|
| GET | `/painel/resumo` | `{ativos, atrasados, solicitacoes_pendentes, itens_cadastrados, devolvidos_no_mes}` |
| GET | `/painel/mais-usados` | `[{item, quantidade}]` top 5 |
| GET | `/painel/por-localizacao` | `[{localizacao, emprestimos}]` |

## 7. Notificações

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/notificacoes` | autenticado | Últimas 20 + `nao_lidas` |
| PATCH | `/notificacoes/:id/lida` | dono | Marca uma como lida |
| PATCH | `/notificacoes/lidas` | autenticado | Marca todas como lidas |

Tipos de notificação: `SOLICITACAO` (admin avisa que chegou pedido), `APROVACAO`,
`RECUSA`, `RETIRADA`, `ATRASO` (criada automaticamente quando o prazo vence),
`DEVOLUCAO` e `CANCELAMENTO`.

A verificação de atraso roda junto com a listagem das notificações e é
idempotente: só cria aviso para empréstimos vencidos que ainda não tenham um
aviso do tipo `ATRASO`, de modo que abrir a página várias vezes não duplica
mensagens.

## 8. Vitrine pública

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/publico/itens` | público | `?busca=&categoria=&localizacao=` — sem dados de usuários |
| GET | `/publico/categorias` | público | Categorias com contagem de itens ativos |

A vitrine expõe apenas nome, descrição, categoria, localização, quantidade total e
disponibilidade — nenhum nome de aluno, e-mail ou histórico. Decisão registrada por
minimização de dados (LGPD, art. 6º, III).

## 9. Mapa de páginas (front-end)

| Arquivo | Acesso | Função |
|---|---|---|
| `public/index.html` | público | Vitrine + entrada para login |
| `public/login.html` | público | Login e cadastro em abas |
| `public/catalogo.html` | aluno/admin | Busca, filtros, cartões de item |
| `public/item.html?id=` | aluno/admin | Detalhe, linha do tempo, solicitação, QR |
| `public/meus-emprestimos.html` | aluno/admin | Situação, cancelamento, histórico |
| `public/admin.html` | admin | Categorias, itens, fila de aprovação |
| `public/painel.html` | admin | Indicadores |

## 10. Erros previstos e significado

| Código | Exemplo | Ação esperada do usuário |
|---|---|---|
| 400 | `"Informe o e-mail."` | Corrigir o campo indicado |
| 401 | `"Sessão expirada."` | Entrar novamente |
| 403 | `"Apenas administradores..."` | Usar conta com perfil adequado |
| 404 | `"Item não encontrado."` | Voltar ao catálogo |
| 409 | `"Sem unidade livre no período."` | Escolher outra data (a próxima livre vem no `detalhe`) |
| 422 | `"Data de retirada no passado."` | Escolher data a partir de hoje |
| 500 | `"Erro inesperado. Tente novamente."` | Repetir; se persistir, avisar o suporte |
