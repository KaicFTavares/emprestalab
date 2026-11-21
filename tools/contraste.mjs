/**
 * Verificador de contraste WCAG 2.1 do design system do EmprestaLab.
 *
 * Uso: node tools/contraste.mjs
 *
 * O RNF07 exige contraste mínimo de 4,5:1 para texto normal. Este script
 * calcula a razão de contraste de cada par usado na interface e falha (código
 * de saída 1) se algum par estiver abaixo do limite. Assim a afirmação
 * "contraste adequado" do relatório é medida, não declarada.
 *
 * Fórmula: (L1 + 0,05) / (L2 + 0,05), com L = luminância relativa.
 */
const LIMITE_TEXTO_NORMAL = 4.5;
const LIMITE_TEXTO_GRANDE = 3.0; // texto >= 18,66px bold ou >= 24px
const LIMITE_UI = 3.0; // bordas de componentes e ícones

function paraRgb(hex) {
  const limpo = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(limpo.slice(i, i + 2), 16));
}

/** Luminância relativa de uma cor sRGB (WCAG 2.1). */
function luminancia(hex) {
  const canais = paraRgb(hex).map((valor) => {
    const srgb = valor / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

function razaoDeContraste(hexA, hexB) {
  const la = luminancia(hexA);
  const lb = luminancia(hexB);
  const [clara, escura] = la > lb ? [la, lb] : [lb, la];
  return (clara + 0.05) / (escura + 0.05);
}

/**
 * Pares realmente usados na interface, com a cor de fundo e a cor do texto.
 * Os nomes explicam onde cada par aparece.
 *
 * Observação sobre bordas: a WCAG 1.4.11 exige 3:1 apenas para elementos que
 * transmitem informação (bordas de campos, cartões e botões). Separadores
 * puramente decorativos ficam com 1:1 de exigência, porque a informação não
 * depende deles — o cartão se distingue pelo fundo e pela sombra.
 */
const PARES = [
  ['texto normal sobre superfície', '#231f20', '#ffffff', LIMITE_TEXTO_NORMAL],
  ['texto suave sobre superfície', '#5a5a5a', '#ffffff', LIMITE_TEXTO_NORMAL],
  ['link sobre superfície', '#176073', '#ffffff', LIMITE_TEXTO_NORMAL],
  ['botão principal (verde UFAM)', '#231f20', '#00a551', LIMITE_TEXTO_NORMAL],
  ['botão secundário (petróleo)', '#ffffff', '#0d3049', LIMITE_TEXTO_NORMAL],
  ['botão de perigo', '#ffffff', '#b3121a', LIMITE_TEXTO_NORMAL],
  ['texto no cabeçalho do site', '#ffffff', '#0d3049', LIMITE_TEXTO_NORMAL],
  ['rodapé (texto sobre petróleo)', '#ffffff', '#0d3049', LIMITE_TEXTO_NORMAL],
  ['badge disponível', '#00642f', '#e6f7ee', LIMITE_TEXTO_NORMAL],
  ['badge aprovado', '#0d3049', '#e4eef2', LIMITE_TEXTO_NORMAL],
  ['badge retirado', '#7a5200', '#fdf3dd', LIMITE_TEXTO_NORMAL],
  ['badge atrasado', '#a3121a', '#fdeaea', LIMITE_TEXTO_NORMAL],
  ['badge encerrado', '#5e2468', '#f2ecf4', LIMITE_TEXTO_NORMAL],
  ['borda de campo', '#8a8f93', '#ffffff', LIMITE_UI],
  ['borda de cartão (com informação)', '#8a8f93', '#ffffff', LIMITE_UI],
  ['separador decorativo', '#dfe3e6', '#ffffff', 1.0],
  ['fundo da página', '#f4f6f5', '#231f20', LIMITE_TEXTO_NORMAL],
];

console.log('Contraste do design system — WCAG 2.1\n');
console.log('uso'.padEnd(38), 'par'.padEnd(20), 'razão'.padStart(7), '  mínimo', '  resultado');
console.log('-'.repeat(96));

let falhas = 0;
for (const [nome, corTexto, corFundo, minimo] of PARES) {
  const razao = razaoDeContraste(corTexto, corFundo);
  const aprovado = razao >= minimo;
  if (!aprovado) falhas += 1;
  console.log(
    `${nome.padEnd(38)} ${(corTexto + ' / ' + corFundo).padEnd(20)} ${razao.toFixed(2).padStart(7)}:1  ${minimo.toFixed(1)}:1  ${aprovado ? 'OK' : 'FALHA'}`
  );
}

console.log('-'.repeat(96));
console.log(
  falhas === 0
    ? `Todos os ${PARES.length} pares atendem ao mínimo exigido.`
    : `${falhas} par(es) abaixo do mínimo. Ajuste as cores antes de publicar.`
);

process.exit(falhas === 0 ? 0 : 1);
