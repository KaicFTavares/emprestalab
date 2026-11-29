-- ============================================================================
-- EmprestaLab — esquema do banco de dados (PostgreSQL 16)
-- Execute com: npm run db:init   (ou: psql "$DATABASE_URL" -f db/schema.sql)
-- ============================================================================

-- ---------------------------------------------------------------------------
-- usuarios: alunos e administradores. A senha nunca é gravada em texto puro:
-- a coluna guarda apenas o hash bcrypt (RN02).
--
-- O identificador de acesso é o CPF, como no RU Digital da UFAM. Ele é
-- guardado só com dígitos (11 caracteres) e formatado apenas na tela. O
-- dígito verificador é conferido na aplicação, antes de chegar ao banco.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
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

-- ---------------------------------------------------------------------------
-- categorias: agrupamento dos itens (Sensores, Microcontroladores, ...).
-- ON DELETE RESTRICT impede apagar categoria com itens vinculados.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categorias (
  id        SERIAL PRIMARY KEY,
  nome      VARCHAR(80) NOT NULL,
  descricao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT categorias_nome_unico UNIQUE (nome)
);

-- ---------------------------------------------------------------------------
-- itens: o bem que pode ser emprestado. "ativo" implementa a exclusão lógica
-- (RN08): o registro nunca é apagado, para preservar o histórico.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS itens (
  id               SERIAL PRIMARY KEY,
  nome             VARCHAR(120) NOT NULL,
  descricao        TEXT,
  categoria_id     INTEGER NOT NULL REFERENCES categorias (id) ON DELETE RESTRICT,
  localizacao      VARCHAR(120) NOT NULL,
  quantidade_total INTEGER NOT NULL DEFAULT 1,
  estado           VARCHAR(10) NOT NULL DEFAULT 'BOM',
  ativo            BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT itens_quantidade_nao_negativa CHECK (quantidade_total >= 0),
  CONSTRAINT itens_estado_valido CHECK (estado IN ('NOVO', 'BOM', 'REGULAR', 'RUIM')),
  CONSTRAINT itens_nome_minimo CHECK (char_length(trim(nome)) >= 2)
);

-- ---------------------------------------------------------------------------
-- emprestimos: registro central do domínio.
--
-- Colunas de data:
--   data_solicitacao      dia em que o aluno pediu o item
--   data_inicio_prevista  dia combinado para a retirada (informado pelo aluno)
--   data_retirada         dia em que a retirada aconteceu de fato (NULL antes)
--   data_prevista         devolução prevista = data_inicio_prevista + 7 dias (RN05)
--   data_devolucao        dia em que o item voltou (NULL enquanto fora)
--
-- As datas são DATE (sem hora e sem fuso): o que importa no domínio é o dia,
-- não o instante. O fuso do servidor é fixado em America/Manaus pelo
-- scripts/init-db.js, para que CURRENT_DATE seja o dia do ICET.
--
-- O atraso NÃO é uma coluna: é calculado por comparação com CURRENT_DATE,
-- porque é um dado derivado (decisão documentada no ADR-001).
-- A quantidade de itens em circulação também não é coluna: é calculada.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS emprestimos (
  id                    SERIAL PRIMARY KEY,
  usuario_id            INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE RESTRICT,
  item_id               INTEGER NOT NULL REFERENCES itens (id) ON DELETE RESTRICT,
  aprovador_id          INTEGER REFERENCES usuarios (id) ON DELETE SET NULL,
  data_solicitacao      DATE NOT NULL DEFAULT CURRENT_DATE,
  data_inicio_prevista  DATE NOT NULL,
  data_retirada         DATE,
  data_prevista         DATE NOT NULL,
  data_devolucao        DATE,
  status                VARCHAR(12) NOT NULL DEFAULT 'SOLICITADO',
  estado_devolucao      VARCHAR(10),
  observacao            TEXT,

  CONSTRAINT emprestimos_status_valido CHECK (
    status IN ('SOLICITADO', 'APROVADO', 'RECUSADO', 'RETIRADO', 'DEVOLVIDO', 'CANCELADO')
  ),
  CONSTRAINT emprestimos_estado_devolucao_valido CHECK (
    estado_devolucao IS NULL OR estado_devolucao IN ('NOVO', 'BOM', 'REGULAR', 'RUIM')
  ),
  CONSTRAINT emprestimos_prazo_positivo CHECK (data_prevista > data_inicio_prevista),
  CONSTRAINT emprestimos_retirada_coerente CHECK (
    data_retirada IS NULL OR data_retirada >= data_solicitacao
  ),
  CONSTRAINT emprestimos_devolucao_coerente CHECK (
    data_devolucao IS NULL OR (data_retirada IS NOT NULL AND data_devolucao >= data_retirada)
  )
);

-- ---------------------------------------------------------------------------
-- notificacoes: avisos internos exibidos no sino da interface (RF18).
-- ON DELETE CASCADE: se o empréstimo for removido, o aviso perde o sentido.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notificacoes (
  id           SERIAL PRIMARY KEY,
  usuario_id   INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  emprestimo_id INTEGER REFERENCES emprestimos (id) ON DELETE CASCADE,
  tipo         VARCHAR(15) NOT NULL,
  mensagem     VARCHAR(255) NOT NULL,
  lida         BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT notificacoes_tipo_valido CHECK (
    tipo IN ('SOLICITACAO', 'APROVACAO', 'RECUSA', 'RETIRADA', 'ATRASO', 'DEVOLUCAO', 'CANCELAMENTO')
  )
);

-- ---------------------------------------------------------------------------
-- sessoes: armazenamento das sessões do express-session (connect-pg-simple).
-- Declarada aqui para que o schema seja completo e para que db:reset possa
-- limpar a tabela mesmo antes de o servidor criar a primeira sessão.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessoes (
  sid    VARCHAR NOT NULL,
  sess   JSON    NOT NULL,
  expire TIMESTAMP(6) NOT NULL,

  CONSTRAINT sessoes_pkey PRIMARY KEY (sid)
);

CREATE INDEX IF NOT EXISTS idx_sessoes_expire ON sessoes (expire);

-- ---------------------------------------------------------------------------
-- Índices para as consultas realmente usadas pela aplicação.
-- A disponibilidade filtra por item e status; a fila do administrador por
-- status; o histórico do aluno por usuário.
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_itens_categoria    ON itens (categoria_id);
CREATE INDEX IF NOT EXISTS idx_itens_ativo        ON itens (ativo);
CREATE INDEX IF NOT EXISTS idx_emprestimos_item   ON emprestimos (item_id, status);
CREATE INDEX IF NOT EXISTS idx_emprestimos_usuario ON emprestimos (usuario_id, status);
CREATE INDEX IF NOT EXISTS idx_emprestimos_status ON emprestimos (status);
CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario ON notificacoes (usuario_id, lida);

-- ---------------------------------------------------------------------------
-- View auxiliar: situação de cada empréstimo com item, aluno e dias restantes.
-- Centraliza o cálculo do atraso em um único lugar (usada pelo histórico e
-- pelo painel). "atrasado" é derivado, nunca armazenado.
-- ---------------------------------------------------------------------------
-- O DROP é necessário porque o PostgreSQL não permite trocar o tipo de uma
-- coluna de view com CREATE OR REPLACE.
DROP VIEW IF EXISTS vw_emprestimos;

CREATE VIEW vw_emprestimos AS
SELECT
  e.id,
  e.status,
  e.data_solicitacao::text    AS data_solicitacao,
  e.data_inicio_prevista::text AS data_inicio_prevista,
  e.data_retirada::text       AS data_retirada,
  e.data_prevista::text        AS data_prevista,
  e.data_devolucao::text       AS data_devolucao,
  e.observacao,
  e.estado_devolucao,
  u.id   AS usuario_id,
  u.nome AS usuario_nome,
  i.id   AS item_id,
  i.nome AS item_nome,
  i.localizacao,
  c.nome AS categoria_nome,
  (e.status = 'RETIRADO' AND e.data_prevista < CURRENT_DATE) AS atrasado,
  CASE
    WHEN e.status = 'RETIRADO' THEN (e.data_prevista - CURRENT_DATE)
    ELSE NULL
  END AS dias_restantes
FROM emprestimos e
JOIN usuarios   u ON u.id = e.usuario_id
JOIN itens      i ON i.id = e.item_id
JOIN categorias c ON c.id = i.categoria_id;
