/**
 * Gera os diagramas do manual de estudo em SVG.
 *
 * Por que um gerador e não imagens prontas? Porque SVG é texto: versiona no
 * Git, abre no navegador, no VS Code e no Word, e pode ser corrigido sem
 * editor de imagem. Rodar `node tools/gerar-diagramas.mjs` recria tudo.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'img', 'estudo');

const C = {
  ink: '#231f20',
  muted: '#5b6b73',
  line: '#c3ced4',
  navy: '#0f3550',
  green: '#00874a',
  greenSoft: '#e9f7ef',
  amber: '#a06b12',
  amberSoft: '#fdf4e3',
  red: '#a8342b',
  redSoft: '#fdecea',
  white: '#ffffff',
};

const FONTE = "Inter, 'Segoe UI', Helvetica, Arial, sans-serif";

const esc = (texto) =>
  String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function svg(largura, altura, corpo) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" font-family="${FONTE}">
  <defs>
    <marker id="seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="${C.muted}"/>
    </marker>
    <marker id="seta-verde" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="${C.green}"/>
    </marker>
    <marker id="seta-vermelha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="${C.red}"/>
    </marker>
  </defs>
  <rect width="${largura}" height="${altura}" fill="${C.white}"/>
${corpo}
</svg>
`;
}

const texto = (x, y, conteudo, { tamanho = 13, peso = 400, cor = C.ink, ancora = 'start' } = {}) =>
  `  <text x="${x}" y="${y}" font-size="${tamanho}" font-weight="${peso}" fill="${cor}" text-anchor="${ancora}">${esc(conteudo)}</text>`;

const retangulo = (x, y, w, h, { fundo = C.white, borda = C.line, raio = 10, espessura = 1.5, tracejada = false } = {}) =>
  `  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${raio}" fill="${fundo}" stroke="${borda}" stroke-width="${espessura}"${tracejada ? ' stroke-dasharray="6 5"' : ''}/>`;

/** Caixa com título e descrição curta. */
function caixa(x, y, w, h, titulo, descricao, tom = 'neutro') {
  const paletas = {
    neutro: { fundo: C.white, borda: C.line, titulo: C.ink },
    marinho: { fundo: C.navy, borda: C.navy, titulo: C.white },
    verde: { fundo: C.greenSoft, borda: C.green, titulo: C.ink },
    ambar: { fundo: C.amberSoft, borda: C.amber, titulo: C.ink },
    vermelho: { fundo: C.redSoft, borda: C.red, titulo: C.ink },
  };
  const p = paletas[tom];
  const partes = [retangulo(x, y, w, h, { fundo: p.fundo, borda: p.borda })];

  if (descricao) {
    partes.push(texto(x + w / 2, y + h / 2 - 3, titulo, { tamanho: 14, peso: 600, cor: p.titulo, ancora: 'middle' }));
    partes.push(texto(x + w / 2, y + h / 2 + 15, descricao, { tamanho: 11, cor: tom === 'marinho' ? '#c9dbe6' : C.muted, ancora: 'middle' }));
  } else {
    partes.push(texto(x + w / 2, y + h / 2 + 5, titulo, { tamanho: 14, peso: 600, cor: p.titulo, ancora: 'middle' }));
  }
  return partes.join('\n');
}

/** Seta reta com rótulo opcional no meio. */
function seta(x1, y1, x2, y2, rotulo = '', { cor = 'seta', dashed = false, deslocamento = -8 } = {}) {
  const partes = [
    `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.muted}" stroke-width="1.6" marker-end="url(#${cor})"${dashed ? ' stroke-dasharray="5 4"' : ''}/>`,
  ];
  if (rotulo) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 + deslocamento;
    const largura = rotulo.length * 6.2 + 10;
    partes.push(`  <rect x="${mx - largura / 2}" y="${my - 11}" width="${largura}" height="16" fill="${C.white}"/>`);
    partes.push(texto(mx, my + 1, rotulo, { tamanho: 11, cor: C.muted, ancora: 'middle' }));
  }
  return partes.join('\n');
}

/** Linha poligonal (para desvios). */
function caminho(pontos, rotulo = '') {
  const d = pontos.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
  const partes = [`  <path d="${d}" fill="none" stroke="${C.muted}" stroke-width="1.6" marker-end="url(#seta)"/>`];
  if (rotulo) {
    const [px, py] = pontos[Math.floor(pontos.length / 2)];
    partes.push(texto(px + 8, py - 8, rotulo, { tamanho: 11, cor: C.muted }));
  }
  return partes.join('\n');
}

function titulo(largura, texto1, texto2) {
  return [
    texto(40, 38, texto1, { tamanho: 17, peso: 700, cor: C.navy }),
    texto(40, 58, texto2, { tamanho: 12, cor: C.muted }),
  ].join('\n');
}

// ---------------------------------------------------------------------------
// 1. Arquitetura em camadas
// ---------------------------------------------------------------------------
function arquitetura() {
  const partes = [titulo(1000, 'Arquitetura em camadas', 'Cada requisição atravessa as camadas de cima para baixo; cada camada só conversa com a vizinha.')];

  partes.push(caixa(400, 80, 200, 64, 'Navegador', 'HTML, CSS e JavaScript', 'marinho'));
  partes.push(seta(500, 144, 500, 178, 'HTTP'));

  partes.push(retangulo(250, 178, 500, 452, { fundo: '#fbfcfc', borda: C.navy, tracejada: true }));
  partes.push(texto(272, 202, 'Aplicação Express (Node.js)', { tamanho: 12, peso: 600, cor: C.navy }));

  const camadas = [
    ['Rotas', 'define URL, método e quem pode acessar'],
    ['Middlewares', 'sessão, perfil e tratamento de erros'],
    ['Controladores', 'lê a requisição e monta a resposta'],
    ['Serviços', 'regras de negócio (RN01 a RN13)'],
    ['Repositórios', 'SQL parametrizado, sem regra'],
  ];
  let y = 218;
  camadas.forEach(([nome, descricao], indice) => {
    partes.push(caixa(280, y, 440, 62, nome, descricao, indice === 3 ? 'verde' : 'neutro'));
    if (indice < camadas.length - 1) partes.push(seta(500, y + 62, 500, y + 84));
    y += 84;
  });

  partes.push(seta(500, 630, 500, 664, 'SQL'));
  partes.push(caixa(370, 664, 260, 70, 'PostgreSQL', 'schema.sql · seed.sql · vw_emprestimos', 'marinho'));

  return svg(1000, 772, partes.join('\n'));
}

// ---------------------------------------------------------------------------
// 2. Modelo de dados
// ---------------------------------------------------------------------------
function entidade(x, y, w, nome, campos, { cor = C.navy } = {}) {
  const alturaCabecalho = 32;
  const alturaLinha = 20;
  const h = alturaCabecalho + campos.length * alturaLinha + 10;
  const partes = [
    retangulo(x, y, w, h, { fundo: C.white, borda: C.line }),
    `  <path d="M ${x} ${y + alturaCabecalho} L ${x + w} ${y + alturaCabecalho}" stroke="${C.line}" stroke-width="1.5"/>`,
    `  <path d="M ${x} ${y + 10} a 10 10 0 0 1 10 -10 L ${x + w - 10} ${y} a 10 10 0 0 1 10 10 L ${x + w} ${y + alturaCabecalho} L ${x} ${y + alturaCabecalho} Z" fill="${cor}"/>`,
    texto(x + 12, y + 21, nome, { tamanho: 13, peso: 700, cor: C.white }),
  ];
  campos.forEach((campo, i) => {
    const chave = campo.endsWith(' PK') || campo.endsWith(' FK');
    partes.push(
      texto(x + 12, y + alturaCabecalho + 16 + i * alturaLinha, campo, {
        tamanho: 11.5,
        cor: chave ? C.navy : C.ink,
        peso: chave ? 600 : 400,
      })
    );
  });
  return { markup: partes.join('\n'), altura: h };
}

function modeloDados() {
  const partes = [titulo(1000, 'Modelo de dados', 'Seis tabelas. O empréstimo é o centro: liga um usuário a um item e guarda o histórico.')];

  const usuarios = entidade(30, 80, 240, 'usuarios', ['id PK', 'nome', 'cpf UNIQUE', 'senha_hash', 'perfil', 'criado_em']);
  const itens = entidade(30, 330, 240, 'itens', ['id PK', 'nome', 'categoria_id FK', 'localizacao', 'quantidade_total', 'estado', 'ativo']);
  const categorias = entidade(30, 560, 240, 'categorias', ['id PK', 'nome UNIQUE', 'descricao']);
  const emprestimos = entidade(400, 250, 260, 'emprestimos', ['id PK', 'usuario_id FK', 'item_id FK', 'aprovador_id FK', 'status', 'data_inicio_prevista', 'data_prevista', 'data_retirada', 'data_devolucao', 'estado_devolucao']);
  const notificacoes = entidade(740, 250, 230, 'notificacoes', ['id PK', 'usuario_id FK', 'emprestimo_id FK', 'tipo', 'mensagem', 'lida']);
  const sessoes = entidade(740, 560, 230, 'sessoes', ['sid PK', 'sess', 'expire']);

  partes.push(usuarios.markup, itens.markup, categorias.markup, emprestimos.markup, notificacoes.markup, sessoes.markup);

  partes.push(seta(270, 200, 400, 300, '1:N'));
  partes.push(seta(270, 400, 400, 400, '1:N'));
  partes.push(seta(150, 560, 150, 470, '1:N'));
  partes.push(seta(660, 330, 740, 330, '1:N'));
  partes.push(caminho([[270, 130], [855, 130], [855, 250]], '1:N'));

  partes.push(texto(740, 700, 'sessoes guarda a sessão HTTP (connect-pg-simple).', { tamanho: 11, cor: C.muted }));
  partes.push(texto(740, 716, 'A view vw_emprestimos calcula atraso e dias restantes.', { tamanho: 11, cor: C.muted }));

  return svg(1000, 740, partes.join('\n'));
}

// ---------------------------------------------------------------------------
// 3. Máquina de estados do empréstimo
// ---------------------------------------------------------------------------
function estados() {
  const partes = [titulo(1000, 'Máquina de estados do empréstimo', 'Cada ação só é aceita se o status atual estiver na coluna "de" da tabela de transições.')];

  partes.push(caixa(60, 190, 160, 62, 'SOLICITADO', null, 'ambar'));
  partes.push(caixa(300, 190, 160, 62, 'APROVADO', null, 'neutro'));
  partes.push(caixa(540, 190, 160, 62, 'RETIRADO', null, 'verde'));
  partes.push(caixa(780, 190, 160, 62, 'DEVOLVIDO', null, 'neutro'));

  partes.push(caixa(60, 370, 160, 62, 'RECUSADO', null, 'vermelho'));
  partes.push(caixa(300, 370, 160, 62, 'CANCELADO', null, 'vermelho'));

  partes.push(seta(220, 221, 300, 221, 'aprovar'));
  partes.push(seta(460, 221, 540, 221, 'retirar'));
  partes.push(seta(700, 221, 780, 221, 'devolver'));
  partes.push(seta(140, 252, 140, 370, 'recusar'));
  partes.push(seta(380, 252, 380, 370, 'cancelar'));
  partes.push(seta(222, 208, 342, 370, 'cancelar'));

  partes.push(texto(60, 490, 'Estados finais: DEVOLVIDO, RECUSADO e CANCELADO não recebem novas ações.', { tamanho: 12, cor: C.muted }));
  partes.push(texto(60, 510, 'A devolução pode ser registrada mesmo fora do prazo — o atraso fica no histórico.', { tamanho: 12, cor: C.muted }));

  return svg(1000, 545, partes.join('\n'));
}

// ---------------------------------------------------------------------------
// 4. Disponibilidade (RN04)
// ---------------------------------------------------------------------------
function barra(x, y, w, h, tom = 'neutro') {
  const cores = {
    neutro: { fundo: '#e7edf1', borda: '#9fb3bf' },
    verde: { fundo: C.greenSoft, borda: C.green },
    ambar: { fundo: C.amberSoft, borda: C.amber },
  };
  return retangulo(x, y, w, h, { fundo: cores[tom].fundo, borda: cores[tom].borda, raio: 6 });
}

function disponibilidade() {
  const partes = [titulo(1000, 'Como o sistema calcula disponibilidade (RN04)', 'Dois intervalos se sobrepõem quando o início de um é anterior ao fim do outro E o fim é posterior ao início do outro.')];

  // Cenário 1: sobreposição
  partes.push(texto(40, 100, 'Sobrepostos → concorrem pela mesma unidade', { tamanho: 13, peso: 700, cor: C.navy }));
  partes.push(texto(120, 128, 'Empréstimo A  [12/01, 19/01)', { tamanho: 11.5, peso: 600 }));
  partes.push(barra(120, 136, 400, 30, 'neutro'));
  partes.push(texto(560, 190, 'Empréstimo B  [16/01, 23/01)', { tamanho: 11.5, peso: 600 }));
  partes.push(barra(320, 198, 400, 30, 'neutro'));
  partes.push(retangulo(320, 136, 200, 92, { fundo: 'rgba(0,135,74,0.14)', borda: C.green, raio: 4 }));
  partes.push(texto(420, 250, 'trecho em conflito (16/01 a 19/01)', { tamanho: 11, cor: C.green, ancora: 'middle' }));

  // Cenário 2: encostados
  partes.push(texto(40, 300, 'Encostados → NÃO concorrem (comparação estrita)', { tamanho: 13, peso: 700, cor: C.navy }));
  partes.push(texto(120, 328, 'A  [12/01, 17/01)', { tamanho: 11.5, peso: 600 }));
  partes.push(texto(420, 328, 'B  [17/01, 24/01)', { tamanho: 11.5, peso: 600 }));
  partes.push(barra(120, 336, 300, 30, 'verde'));
  partes.push(barra(420, 336, 300, 30, 'verde'));
  partes.push(`  <line x1="420" y1="326" x2="420" y2="376" stroke="${C.green}" stroke-width="2" stroke-dasharray="4 3"/>`);
  partes.push(texto(420, 394, '17/01 é o dia da devolução e da retirada', { tamanho: 11, cor: C.green, ancora: 'middle' }));

  // Fórmula
  partes.push(retangulo(40, 424, 920, 132, { fundo: '#fbfcfc', borda: C.line }));
  partes.push(texto(60, 452, 'A conta que o banco faz', { tamanho: 12, peso: 700, cor: C.navy }));
  partes.push(texto(60, 478, 'comprometidas = COUNT(emprestimos', { tamanho: 12 }));
  partes.push(texto(76, 498, 'WHERE item_id = $1  AND status IN (\'APROVADO\', \'RETIRADO\')', { tamanho: 12, cor: C.muted }));
  partes.push(texto(76, 518, 'AND COALESCE(data_retirada, data_inicio_prevista) < $2', { tamanho: 12, cor: C.muted }));
  partes.push(texto(76, 538, 'AND data_prevista > $3)', { tamanho: 12, cor: C.muted }));
  partes.push(texto(640, 508, 'disponiveis =', { tamanho: 12.5, peso: 600, cor: C.green }));
  partes.push(texto(640, 530, 'quantidade_total − comprometidas', { tamanho: 12.5, peso: 600, cor: C.green }));

  return svg(1000, 580, partes.join('\n'));
}

// ---------------------------------------------------------------------------
// 5. Sessão e autenticação
// ---------------------------------------------------------------------------
function sessao() {
  const partes = [titulo(1000, 'Login, cookie e sessão', 'A senha nunca vai para o cookie: o navegador guarda só um identificador opaco.')];

  partes.push(caixa(60, 76, 220, 52, 'Navegador', null, 'marinho'));
  partes.push(caixa(390, 76, 220, 52, 'Express', null, 'neutro'));
  partes.push(caixa(720, 76, 220, 52, 'PostgreSQL', null, 'verde'));

  /** Passo numerado: texto acima, seta abaixo. */
  const passo = (numero, x1, x2, y, descricao) => [
    texto(60, y - 9, `${numero}. ${descricao}`, { tamanho: 11.5, cor: C.ink }),
    seta(x1, y, x2, y),
  ].join('\n');

  const passos = [];
  passos.push(passo(1, 280, 390, 178, 'Navegador → Express: POST /api/auth/login { cpf, senha }'));
  passos.push(passo(2, 390, 720, 222, 'Express → PostgreSQL: SELECT senha_hash, perfil FROM usuarios WHERE cpf = $1'));
  passos.push(passo(3, 720, 390, 266, 'PostgreSQL → Express: devolve o hash bcrypt e o perfil'));

  passos.push(texto(60, 305, '4. Express compara com bcrypt.compare(senha, hash)', { tamanho: 11.5, peso: 600, cor: C.navy }));
  passos.push(texto(76, 323, 'se conferir, cria a sessão; se não, responde 401 com mensagem genérica', { tamanho: 11, cor: C.muted }));

  passos.push(passo(5, 390, 720, 362, 'Express → PostgreSQL: INSERT INTO sessoes (sid, sess, expire)'));
  passos.push(passo(6, 390, 280, 406, 'Express → Navegador: Set-Cookie emprestalab.sid (HttpOnly, Secure, SameSite=Lax)'));

  passos.push(`  <line x1="60" y1="440" x2="940" y2="440" stroke="${C.line}" stroke-width="1" stroke-dasharray="4 4"/>`);
  passos.push(texto(60, 462, 'Na requisição seguinte', { tamanho: 11, peso: 700, cor: C.muted }));

  passos.push(passo(7, 280, 390, 496, 'Navegador → Express: GET /api/itens (o navegador envia o cookie sozinho)'));
  passos.push(passo(8, 390, 720, 540, 'Express → PostgreSQL: SELECT sess FROM sessoes WHERE sid = $1'));

  passos.push(texto(60, 579, '9. req.session.usuario = { id, nome, cpf, perfil }', { tamanho: 11.5, peso: 600, cor: C.navy }));
  passos.push(texto(76, 597, 'sem sessão → 401;  perfil diferente do exigido → 403', { tamanho: 11, cor: C.muted }));

  partes.push(passos.join('\n'));

  partes.push(retangulo(60, 620, 880, 58, { fundo: C.greenSoft, borda: C.green }));
  partes.push(texto(80, 644, 'Por que guardar a sessão no banco?', { tamanho: 12, peso: 700 }));
  partes.push(texto(80, 664, 'Na Vercel cada requisição pode cair em um processo diferente. Sessão em memória se perderia a cada instância.', { tamanho: 11.5, cor: C.muted }));

  return svg(1000, 700, partes.join('\n'));
}

// ---------------------------------------------------------------------------
// 6. Publicação (Vercel + Neon)
// ---------------------------------------------------------------------------
function publicacao() {
  const partes = [titulo(1000, 'Publicação: Vercel + PostgreSQL gerenciado', 'O mesmo código do ambiente local roda como função serverless e fala com um PostgreSQL na nuvem.')];

  partes.push(caixa(40, 210, 190, 80, 'Navegador', 'HTTPS', 'marinho'));
  partes.push(retangulo(300, 100, 340, 320, { fundo: '#fbfcfc', borda: C.navy, tracejada: true }));
  partes.push(texto(322, 126, 'Vercel', { tamanho: 12, peso: 700, cor: C.navy }));
  partes.push(caixa(330, 146, 280, 70, 'Arquivos estáticos', 'HTML, CSS, JS e fontes', 'neutro'));
  partes.push(caixa(330, 240, 280, 70, 'api/index.js', 'Express como função serverless', 'verde'));
  partes.push(caixa(330, 330, 280, 70, 'Variáveis de ambiente', 'DATABASE_URL · SEGREDO_SESSAO', 'neutro'));

  partes.push(caixa(720, 230, 230, 80, 'Neon', 'PostgreSQL 18 com SSL', 'verde'));

  partes.push(caixa(40, 400, 190, 80, 'GitHub', 'repositório master', 'neutro'));

  partes.push(seta(230, 250, 330, 180, 'GET /'));
  partes.push(seta(230, 265, 330, 275, 'POST /api'));
  partes.push(seta(610, 275, 720, 270, 'SQL/TLS'));
  partes.push(seta(230, 440, 330, 400, 'git push'));

  partes.push(texto(40, 540, 'A Vercel não hospeda PostgreSQL: ela executa funções. O banco é um serviço separado, conectado por DATABASE_URL.', { tamanho: 12, cor: C.muted }));
  partes.push(texto(40, 560, 'Em produção o cookie é Secure, por isso o app confia no proxy (app.set(\'trust proxy\', 1)).', { tamanho: 12, cor: C.muted }));

  return svg(1000, 600, partes.join('\n'));
}

// ---------------------------------------------------------------------------
// 7. Fluxo de uma solicitação (visão de negócio)
// ---------------------------------------------------------------------------
function fluxoSolicitacao() {
  const partes = [titulo(1000, 'O caminho de uma solicitação', 'Da escolha do item até a devolução: quem faz o quê em cada etapa.')];

  const etapas = [
    ['Aluno', 'escolhe o item\ne a data', 'verde'],
    ['Sistema', 'valida RN04\n(disponibilidade)', 'neutro'],
    ['Admin', 'aprova ou\nrecusa', 'ambar'],
    ['Aluno', 'retira o item\nno laboratório', 'verde'],
    ['Admin', 'registra a\nretirada', 'ambar'],
    ['Aluno', 'devolve', 'verde'],
    ['Admin', 'registra a\ndevolução', 'ambar'],
  ];

  const largura = 118;
  const espaco = 18;
  let x = 40;
  etapas.forEach(([ator, acao, tom], i) => {
    partes.push(texto(x + largura / 2, 100, ator, { tamanho: 11, peso: 700, cor: C.muted, ancora: 'middle' }));
    partes.push(caixa(x, 112, largura, 76, '', null, tom));
    acao.split('\n').forEach((linha, j) => {
      partes.push(texto(x + largura / 2, 146 + j * 16, linha, { tamanho: 11, ancora: 'middle' }));
    });
    if (i < etapas.length - 1) partes.push(seta(x + largura + 2, 150, x + largura + espaco - 2, 150));
    x += largura + espaco;
  });

  partes.push(retangulo(40, 230, 920, 90, { fundo: '#fbfcfc', borda: C.line }));
  partes.push(texto(60, 256, 'Em cada passo o sistema grava uma notificação para quem precisa saber.', { tamanho: 12, peso: 600 }));
  partes.push(texto(60, 278, 'Solicitou → avisa os administradores.  Aprovou/recusou/retirou/devolveu → avisa o aluno.', { tamanho: 11.5, cor: C.muted }));
  partes.push(texto(60, 300, 'O histórico nunca é apagado: devolver muda o status, não remove a linha.', { tamanho: 11.5, cor: C.muted }));

  return svg(1000, 350, partes.join('\n'));
}

// ---------------------------------------------------------------------------

const diagramas = {
  'arquitetura.svg': arquitetura(),
  'modelo-dados.svg': modeloDados(),
  'estados-emprestimo.svg': estados(),
  'disponibilidade.svg': disponibilidade(),
  'sessao.svg': sessao(),
  'publicacao.svg': publicacao(),
  'fluxo-solicitacao.svg': fluxoSolicitacao(),
};

await mkdir(DESTINO, { recursive: true });
for (const [nome, conteudo] of Object.entries(diagramas)) {
  await writeFile(path.join(DESTINO, nome), conteudo, 'utf8');
  console.log(`  ${nome}`);
}
console.log(`\n${Object.keys(diagramas).length} diagramas em docs/img/estudo/`);
