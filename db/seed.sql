-- ============================================================================
-- EmprestaLab — dados de exemplo (seed)
--
-- Objetivo: permitir demonstrar o sistema no primeiro acesso, sem cadastrar
-- tudo à mão. As datas são relativas a CURRENT_DATE, então a demonstração
-- continua coerente em qualquer dia (sempre existe um atrasado, um ativo e
-- uma solicitação pendente).
--
-- Aplicado automaticamente por: npm run db:init
-- É idempotente: rodar de novo não duplica registros.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Usuários de demonstração.
-- Senhas: Admin@2026 (administrador) e Aluno@2026 (alunos).
-- O que está gravado é apenas o hash bcrypt, nunca a senha (RN02).
-- Os CPFs abaixo são fictícios: foram gerados só para a demonstração e não
-- pertencem a nenhuma pessoa real.
-- ---------------------------------------------------------------------------
INSERT INTO usuarios (nome, cpf, senha_hash, perfil) VALUES
  ('Antônio Alberto', '52948371619', '$2b$10$clkCPGySubhzfM0Am8tkkelZGDQEDf/Wj5HSE7YAgqM3ZhGLDiHVO', 'ADMIN'),
  ('Ana Beatriz Souza', '18472639509', '$2b$10$vP3VmsZIyoglu668J6SHTur18TNzGEboLKjRXTVMOAWUhEQOkhgcy', 'ALUNO'),
  ('Carlos Eduardo Lima', '73615948246', '$2b$10$vP3VmsZIyoglu668J6SHTur18TNzGEboLKjRXTVMOAWUhEQOkhgcy', 'ALUNO'),
  ('Beatriz Nascimento', '90527461334', '$2b$10$vP3VmsZIyoglu668J6SHTur18TNzGEboLKjRXTVMOAWUhEQOkhgcy', 'ALUNO')
ON CONFLICT (cpf) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Categorias
-- ---------------------------------------------------------------------------
INSERT INTO categorias (nome, descricao) VALUES
  ('Sensores', 'Sensores de temperatura, distância, luz, movimento e similares'),
  ('Microcontroladores e placas', 'Arduino, ESP32, Raspberry Pi e placas de desenvolvimento'),
  ('Cabos e conectores', 'Jumpers, cabos USB, conectores e adaptadores'),
  ('Ferramentas', 'Multímetros, ferros de solda, chaves e alicates'),
  ('Impressão 3D', 'Impressoras, filamentos e peças de reposição'),
  ('Fontes e energia', 'Fontes de bancada, pilhas, baterias e carregadores')
ON CONFLICT (nome) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Itens (só na primeira execução, para não duplicar a cada db:init)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_categoria_id INTEGER;
BEGIN
  IF (SELECT count(*) FROM itens) > 0 THEN
    RETURN;
  END IF;

  SELECT id INTO v_categoria_id FROM categorias WHERE nome = 'Sensores';
  INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado) VALUES
    ('Sensor DHT11', 'Temperatura e umidade, 3 a 5 V', v_categoria_id, 'Lab. de Robótica', 4, 'BOM'),
    ('Sensor ultrassônico HC-SR04', 'Medição de distância de 2 cm a 400 cm', v_categoria_id, 'Lab. de Robótica', 3, 'BOM'),
    ('Sensor de luminosidade LDR', 'Resistor dependente de luz', v_categoria_id, 'Almoxarifado ICET', 6, 'BOM');

  SELECT id INTO v_categoria_id FROM categorias WHERE nome = 'Microcontroladores e placas';
  INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado) VALUES
    ('Arduino Uno R3', 'Placa de desenvolvimento ATmega328P', v_categoria_id, 'Lab. de Robótica', 5, 'BOM'),
    ('ESP32 DevKit v1', 'Microcontrolador com Wi-Fi e Bluetooth', v_categoria_id, 'Lab. de Robótica', 6, 'NOVO'),
    ('Raspberry Pi 4 (4 GB)', 'Computador de placa única', v_categoria_id, 'NETGI', 2, 'BOM'),
    ('Osciloscópio digital 100 MHz', 'Equipamento de bancada, em manutenção', v_categoria_id, 'NETGI', 0, 'REGULAR');

  SELECT id INTO v_categoria_id FROM categorias WHERE nome = 'Cabos e conectores';
  INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado) VALUES
    ('Kit de jumpers macho-macho', 'Pacote com 40 unidades', v_categoria_id, 'Lab. de Robótica', 10, 'BOM'),
    ('Protoboard 830 pontos', 'Placa de prototipagem', v_categoria_id, 'Lab. de Robótica', 6, 'BOM'),
    ('Cabo USB-B para Arduino', 'Cabo de 1,5 m', v_categoria_id, 'Almoxarifado ICET', 4, 'REGULAR');

  SELECT id INTO v_categoria_id FROM categorias WHERE nome = 'Ferramentas';
  INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado) VALUES
    ('Multímetro digital', 'Tensão, corrente, resistência e continuidade', v_categoria_id, 'Sala 313', 3, 'BOM'),
    ('Ferro de solda 60 W', 'Com suporte e estanho', v_categoria_id, 'Sala 313', 2, 'REGULAR'),
    ('Kit de chaves de precisão', 'Conjunto com 24 pontas', v_categoria_id, 'Sala 313', 2, 'BOM');

  SELECT id INTO v_categoria_id FROM categorias WHERE nome = 'Impressão 3D';
  INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado) VALUES
    ('Impressora 3D Ender 3', 'Impressão FDM, mesa 220 x 220 mm', v_categoria_id, 'Sala 313', 1, 'BOM'),
    ('Filamento PLA 1 kg', 'Diâmetro 1,75 mm, cor cinza', v_categoria_id, 'Sala 313', 5, 'NOVO');

  SELECT id INTO v_categoria_id FROM categorias WHERE nome = 'Fontes e energia';
  INSERT INTO itens (nome, descricao, categoria_id, localizacao, quantidade_total, estado) VALUES
    ('Fonte de bancada ajustável', '0 a 30 V, 5 A', v_categoria_id, 'NETGI', 2, 'BOM'),
    ('Servo motor SG90', 'Micro servo 180 graus', v_categoria_id, 'Lab. de Robótica', 8, 'BOM');
END $$;

-- ---------------------------------------------------------------------------
-- Empréstimos de demonstração (também só na primeira execução).
-- Cobre todos os estados relevantes: atrasado, no prazo, pendente,
-- aprovado aguardando retirada e devolvido.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_admin   INTEGER;
  v_ana     INTEGER;
  v_carlos  INTEGER;
  v_beatriz INTEGER;
  v_item    INTEGER;
BEGIN
  IF (SELECT count(*) FROM emprestimos) > 0 THEN
    RETURN;
  END IF;

  SELECT id INTO v_admin   FROM usuarios WHERE cpf = '52948371619';
  SELECT id INTO v_ana     FROM usuarios WHERE cpf = '18472639509';
  SELECT id INTO v_carlos  FROM usuarios WHERE cpf = '73615948246';
  SELECT id INTO v_beatriz FROM usuarios WHERE cpf = '90527461334';

  -- 1) Ana: ESP32 retirado, dentro do prazo (devolve daqui a 2 dias)
  SELECT id INTO v_item FROM itens WHERE nome = 'ESP32 DevKit v1';
  INSERT INTO emprestimos (usuario_id, item_id, aprovador_id, data_solicitacao,
                           data_inicio_prevista, data_retirada, data_prevista, status)
  VALUES (v_ana, v_item, v_admin, now() - interval '6 days',
          CURRENT_DATE - 5, CURRENT_DATE - 5, CURRENT_DATE + 2, 'RETIRADO');

  -- 2) Carlos: multímetro retirado e ATRASADO (previsão venceu 5 dias atrás)
  SELECT id INTO v_item FROM itens WHERE nome = 'Multímetro digital';
  INSERT INTO emprestimos (usuario_id, item_id, aprovador_id, data_solicitacao,
                           data_inicio_prevista, data_retirada, data_prevista, status, observacao)
  VALUES (v_carlos, v_item, v_admin, now() - interval '13 days',
          CURRENT_DATE - 12, CURRENT_DATE - 12, CURRENT_DATE - 5, 'RETIRADO',
          'Aluno avisou que devolveria após a prova de Circuitos.');

  -- 3) Ana: solicitação pendente para daqui a 2 dias
  SELECT id INTO v_item FROM itens WHERE nome = 'Sensor DHT11';
  INSERT INTO emprestimos (usuario_id, item_id, data_inicio_prevista, data_prevista, status)
  VALUES (v_ana, v_item, CURRENT_DATE + 2, CURRENT_DATE + 9, 'SOLICITADO');

  -- 4) Beatriz: aprovada, aguardando retirada amanhã
  SELECT id INTO v_item FROM itens WHERE nome = 'Arduino Uno R3';
  INSERT INTO emprestimos (usuario_id, item_id, aprovador_id, data_solicitacao,
                           data_inicio_prevista, data_prevista, status)
  VALUES (v_beatriz, v_item, v_admin, now() - interval '1 day',
          CURRENT_DATE + 1, CURRENT_DATE + 8, 'APROVADO');

  -- 5) Carlos: ferro de solda devolvido no mês passado (histórico)
  SELECT id INTO v_item FROM itens WHERE nome = 'Ferro de solda 60 W';
  INSERT INTO emprestimos (usuario_id, item_id, aprovador_id, data_solicitacao,
                           data_inicio_prevista, data_retirada, data_prevista,
                           data_devolucao, status, estado_devolucao, observacao)
  VALUES (v_carlos, v_item, v_admin, now() - interval '31 days',
          CURRENT_DATE - 30, CURRENT_DATE - 30, CURRENT_DATE - 23,
          CURRENT_DATE - 24, 'DEVOLVIDO', 'BOM', 'Devolvido um dia antes do prazo.');

  -- 6) Beatriz: impressora 3D retirada há 2 dias, no prazo
  SELECT id INTO v_item FROM itens WHERE nome = 'Impressora 3D Ender 3';
  INSERT INTO emprestimos (usuario_id, item_id, aprovador_id, data_solicitacao,
                           data_inicio_prevista, data_retirada, data_prevista, status)
  VALUES (v_beatriz, v_item, v_admin, now() - interval '3 days',
          CURRENT_DATE - 2, CURRENT_DATE - 2, CURRENT_DATE + 5, 'RETIRADO');

  -- Notificações iniciais, para o sino já ter conteúdo na demonstração.
  INSERT INTO notificacoes (usuario_id, tipo, mensagem, lida)
  VALUES (v_admin, 'SOLICITACAO', 'Ana Beatriz solicitou o item Sensor DHT11.', FALSE),
         (v_beatriz, 'APROVACAO', 'Sua solicitação do item Arduino Uno R3 foi aprovada.', FALSE),
         (v_carlos, 'ATRASO', 'A devolução do item Multímetro digital está atrasada.', FALSE);
END $$;

-- ---------------------------------------------------------------------------
-- Alinha as sequências com os IDs existentes.
--
-- O seed normal usa o serial, mas um banco criado por uma versão anterior
-- (ou restaurado de um dump) pode ter registros com IDs explícitos e a
-- sequência ainda em 1. Sem este ajuste, o próximo cadastro tentaria usar um
-- ID já ocupado e falharia com violação de chave primária.
-- ---------------------------------------------------------------------------
SELECT setval(
  pg_get_serial_sequence('usuarios', 'id'),
  GREATEST((SELECT COALESCE(max(id), 0) FROM usuarios), 1),
  (SELECT max(id) FROM usuarios) IS NOT NULL
);

SELECT setval(
  pg_get_serial_sequence('categorias', 'id'),
  GREATEST((SELECT COALESCE(max(id), 0) FROM categorias), 1),
  (SELECT max(id) FROM categorias) IS NOT NULL
);

SELECT setval(
  pg_get_serial_sequence('itens', 'id'),
  GREATEST((SELECT COALESCE(max(id), 0) FROM itens), 1),
  (SELECT max(id) FROM itens) IS NOT NULL
);

SELECT setval(
  pg_get_serial_sequence('emprestimos', 'id'),
  GREATEST((SELECT COALESCE(max(id), 0) FROM emprestimos), 1),
  (SELECT max(id) FROM emprestimos) IS NOT NULL
);

SELECT setval(
  pg_get_serial_sequence('notificacoes', 'id'),
  GREATEST((SELECT COALESCE(max(id), 0) FROM notificacoes), 1),
  (SELECT max(id) FROM notificacoes) IS NOT NULL
);
