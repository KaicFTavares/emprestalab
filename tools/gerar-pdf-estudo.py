#!/usr/bin/env python3
"""
Gera o PDF do material de estudo do EmprestaLab.

Por que um script e não um PDF editado à mão? Porque o material é escrito em
Markdown e muda. O script garante que o PDF seja sempre uma consequência dos
arquivos .md, com capa, sumário, numeração e imagens.

Uso:
    python3 tools/gerar-pdf-estudo.py

Requisitos:
    python3 -m pip install markdown weasyprint
"""

from __future__ import annotations

import html
import re
from pathlib import Path

import markdown
from markdown.extensions.toc import TocExtension
from weasyprint import CSS, HTML

RAIZ = Path(__file__).resolve().parent.parent
ESTUDO = RAIZ / "docs" / "estudo"
SAIDA = ESTUDO / "EmprestaLab-material-de-estudo.pdf"

# A ordem importa: é a ordem de leitura do material.
ARQUIVOS = [
    ("README.md", "Guia de estudo"),
    ("01-manual-do-usuario.md", "Manual do usuário"),
    ("02-manual-tecnico.md", "Manual técnico"),
    ("03-exercicios.md", "Exercícios"),
    ("04-perguntas-da-banca.md", "Perguntas da banca"),
]


def limpar_markdown(texto: str) -> str:
    """Remove o que só faz sentido navegando no GitHub."""
    # Rodapés de navegação entre arquivos.
    texto = re.sub(
        r"^\*\*(?:Anterior|Próximo|Voltar ao índice):\*\*.*$\n?",
        "",
        texto,
        flags=re.MULTILINE,
    )
    # O aviso "PDF para leitura" só faz sentido no Markdown; dentro do próprio
    # PDF ele apontaria para o arquivo que o leitor já está lendo.
    texto = re.sub(
        r"^> \*\*PDF para leitura:\*\*.*$\n?",
        "",
        texto,
        flags=re.MULTILINE,
    )
    # A estrela do emoji não existe em todas as fontes; o losango existe.
    texto = texto.replace("⭐", "★")
    return texto


def converter(texto: str) -> tuple[str, list[dict]]:
    """Markdown -> HTML com ids nos títulos e tokens para o sumário."""
    md = markdown.Markdown(
        extensions=[
            "tables",
            "fenced_code",
            "sane_lists",
            "attr_list",
            TocExtension(permalink=False, toc_depth="2"),
        ]
    )
    corpo = md.convert(texto)
    return corpo, md.toc_tokens


def prefixar_ids(corpo: str, prefixo: str) -> str:
    """Torna os ids únicos entre os cinco arquivos."""
    corpo = re.sub(
        r'id="([^"]+)"',
        lambda m: f'id="{prefixo}{m.group(1)}"',
        corpo,
    )
    corpo = re.sub(
        r'href="#([^"]+)"',
        lambda m: f'href="#{prefixo}{m.group(1)}"',
        corpo,
    )
    return corpo


def texto_limpo(nome: str) -> str:
    """Remove marcação inline do título antes de usar no sumário."""
    nome = re.sub(r"<[^>]+>", "", nome)
    return html.escape(nome.strip())


def achatar(tokens: list[dict], prefixo: str, nivel: int = 1):
    """Percorre a árvore de títulos e devolve (nível, id, texto)."""
    for token in tokens:
        if token["level"] <= 2:
            yield nivel, f'{prefixo}{token["id"]}', texto_limpo(token["name"])
        yield from achatar(token.get("children", []), prefixo, nivel + 1)


def montar_sumario(entradas: list[tuple[int, str, str]]) -> str:
    linhas = [
        '<nav class="toc">',
        '<p class="toc-kicker">EmprestaLab · material de estudo</p>',
        "<h1>Sumário</h1>",
        '<table class="toc-table">',
    ]
    for nivel, ancora, titulo in entradas:
        classe = "lvl1" if nivel == 1 else "lvl2"
        linhas.append(
            f'<tr class="{classe}">'
            f'<td><a href="#{ancora}">{titulo}</a></td>'
            f'<td class="page"><a href="#{ancora}"></a></td>'
            "</tr>"
        )
    linhas.append("</table>")
    linhas.append("</nav>")
    return "\n".join(linhas)


def montar_capa() -> str:
    return """
<section class="cover">
  <div class="cover-bar"></div>
  <div class="cover-top">
    <span class="cover-logo">EL</span>
    <span class="cover-inst">ICET / UFAM</span>
  </div>

  <div class="cover-main">
    <p class="cover-kicker">Material de estudo · Programação Web</p>
    <h1>EmprestaLab</h1>
    <p class="cover-sub">Manual do usuário, manual técnico,<br>
       exercícios e perguntas de banca</p>
    <p class="cover-desc">Um guia para entender o sistema por fora e por dentro —
       e defendê-lo sem decorar.</p>
  </div>

  <div class="cover-bottom">
    <p class="cover-author">Kaic Fernandes Tavares · 22351495</p>
    <p>Prof. Antônio Alberto</p>
    <p>Manaus · Novembro de 2026</p>
    <p class="cover-url">emprestalab-dun.vercel.app</p>
  </div>
</section>
"""


CSS_TEXTO = r"""
@page {
  size: A4;
  margin: 20mm 18mm 18mm 18mm;

  @top-left {
    content: string(chapter);
    font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
    font-size: 8pt;
    color: #5b6b73;
    vertical-align: bottom;
    padding-bottom: 2mm;
  }
  @top-right {
    content: "EmprestaLab · material de estudo";
    font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
    font-size: 8pt;
    color: #5b6b73;
    vertical-align: bottom;
    padding-bottom: 2mm;
  }
  @bottom-center {
    content: counter(page) " / " counter(pages);
    font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
    font-size: 8.5pt;
    color: #5b6b73;
    vertical-align: top;
    padding-top: 2mm;
  }
}

@page cover {
  margin: 0;
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-center { content: none; }
}

html {
  font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
  font-size: 10pt;
  line-height: 1.5;
  color: #231f20;
}

body { margin: 0; }

/* ------------------------------------------------------------------ capa */
.cover {
  page: cover;
  position: relative;
  height: 297mm;
  padding: 26mm 24mm;
  box-sizing: border-box;
  background: #0f3550;
  color: #ffffff;
  overflow: hidden;
}

.cover-bar {
  position: absolute;
  left: 0;
  top: 0;
  width: 9mm;
  height: 297mm;
  background: #00874a;
}

.cover-top {
  display: flex;
  align-items: center;
  gap: 4mm;
  font-size: 9pt;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #c9dbe6;
}

.cover-logo {
  display: inline-block;
  width: 12mm;
  height: 12mm;
  line-height: 12mm;
  text-align: center;
  border: 0.6pt solid #7fa6bd;
  border-radius: 2mm;
  font-weight: 700;
  font-size: 10pt;
  letter-spacing: 0;
  color: #ffffff;
}

.cover-main {
  margin-top: 62mm;
}

.cover-kicker {
  font-size: 10pt;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8fc7a8;
  margin: 0 0 6mm;
}

.cover h1 {
  font-size: 46pt;
  line-height: 1;
  letter-spacing: -0.02em;
  margin: 0 0 7mm;
  color: #ffffff;
  break-before: auto;
  string-set: none;
  bookmark-level: none;
}

.cover-sub {
  font-size: 18pt;
  line-height: 1.25;
  margin: 0 0 8mm;
  color: #e8f0f4;
}

.cover-desc {
  font-size: 10.5pt;
  line-height: 1.5;
  max-width: 110mm;
  margin: 0;
  color: #b9ceda;
}

.cover-bottom {
  position: absolute;
  left: 24mm;
  bottom: 24mm;
  font-size: 9.5pt;
  line-height: 1.7;
  color: #c9dbe6;
}

.cover-bottom p { margin: 0; }

.cover-author {
  font-weight: 700;
  color: #ffffff;
}

.cover-url {
  margin-top: 4mm !important;
  font-size: 8.5pt;
  letter-spacing: 0.04em;
  color: #8fc7a8;
}

/* ---------------------------------------------------------------- sumário */
.toc {
  break-before: page;
}

.toc-kicker {
  font-size: 8.5pt;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #00874a;
  margin: 0 0 2mm;
}

.toc h1 {
  font-size: 24pt;
  color: #0f3550;
  margin: 0 0 8mm;
  break-before: auto;
  string-set: chapter "Sumário";
  bookmark-level: none;
}

.toc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 9pt;
  line-height: 1.35;
}

.toc-table td {
  border: 0;
  padding: 1.2mm 0;
  vertical-align: top;
}

.toc-table tr.lvl1 td {
  font-weight: 700;
  color: #0f3550;
  padding-top: 3.2mm;
  border-top: 0.4pt solid #d7dee2;
}

.toc-table tr.lvl1:first-child td {
  border-top: 0;
  padding-top: 0;
}

.toc-table tr.lvl2 td:first-child {
  padding-left: 6mm;
  font-size: 8.7pt;
}

.toc-table .page {
  width: 14mm;
  text-align: right;
  white-space: nowrap;
}

.toc-table .page a::after {
  content: target-counter(attr(href), page);
  color: #5b6b73;
  font-size: 8.5pt;
}

.toc a {
  color: inherit;
  text-decoration: none;
  border: 0;
}

/* ------------------------------------------------------------- conteúdo */
.doc {
  break-before: page;
}

.doc > h1 {
  font-size: 21pt;
  line-height: 1.15;
  color: #0f3550;
  margin: 0 0 5mm;
  padding-bottom: 2.5mm;
  border-bottom: 0.8pt solid #c3ced4;
  break-before: auto;
  break-after: avoid;
  string-set: chapter content();
}

.doc > h1 ~ h1 {
  break-before: page;
}

h2 {
  font-size: 13.5pt;
  line-height: 1.25;
  color: #0f3550;
  margin: 7mm 0 2.5mm;
  break-after: avoid;
}

h3 {
  font-size: 11pt;
  color: #0f3550;
  margin: 5mm 0 1.8mm;
  break-after: avoid;
}

p {
  margin: 0 0 2.4mm;
  text-align: justify;
  hyphens: auto;
  orphans: 2;
  widows: 2;
}

strong { color: #162a38; }

a {
  color: #0f3550;
  text-decoration: none;
  border-bottom: 0.3pt dotted #9fb3bf;
  overflow-wrap: anywhere;
}

hr {
  border: 0;
  border-top: 0.4pt solid #c3ced4;
  margin: 6mm 0;
}

ul, ol {
  margin: 1.5mm 0 3mm 0;
  padding-left: 6mm;
}

li {
  margin: 0 0 1.1mm;
  text-align: justify;
}

li > p { margin: 0; }

blockquote {
  margin: 3.5mm 0;
  padding: 2.5mm 4mm;
  background: #f2f8f4;
  border-left: 2.5pt solid #00874a;
  break-inside: avoid;
}

blockquote p {
  margin: 0 0 1.4mm;
  font-size: 9.4pt;
}

blockquote p:last-child { margin-bottom: 0; }

/* --------------------------------------------------------------- tabelas */
table {
  width: 100%;
  border-collapse: collapse;
  margin: 3mm 0 4.5mm;
  font-size: 8.2pt;
  line-height: 1.35;
}

thead { display: table-header-group; }

th {
  background: #eaf1f5;
  color: #0f3550;
  text-align: left;
  font-weight: 700;
  padding: 2mm 1.6mm;
  border: 0.3pt solid #c3ced4;
  vertical-align: bottom;
}

td {
  padding: 1.7mm 1.6mm;
  border: 0.3pt solid #c3ced4;
  vertical-align: top;
  overflow-wrap: break-word;
}

th {
  overflow-wrap: break-word;
}

tr { break-inside: avoid; }

/* ----------------------------------------------------------------- código */
pre {
  margin: 3mm 0 4mm;
  padding: 2.8mm 3.2mm;
  background: #f5f8f9;
  border-left: 2.5pt solid #0f3550;
  font-family: "Liberation Mono", "DejaVu Sans Mono", monospace;
  font-size: 7.6pt;
  line-height: 1.4;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  break-inside: avoid;
}

code {
  font-family: "Liberation Mono", "DejaVu Sans Mono", monospace;
  font-size: 0.86em;
  background: #eef2f4;
  padding: 0 0.5mm;
  border-radius: 0.8mm;
}

pre code {
  background: none;
  padding: 0;
  font-size: 1em;
}

/* ---------------------------------------------------------------- imagens */
img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 4mm auto 5mm;
  border: 0.3pt solid #d7dee2;
  border-radius: 1.2mm;
}

/* ------------------------------------------------------------------ links */
.doc a[href^="http"]::after {
  content: " (" attr(href) ")";
  font-size: 7.5pt;
  color: #5b6b73;
  border: 0;
  word-break: break-all;
}
"""


def main() -> None:
    entradas_sumario: list[tuple[int, str, str]] = []
    partes: list[str] = []
    mapa_arquivos: dict[str, str] = {}

    documentos = []

    for indice, (nome, rotulo) in enumerate(ARQUIVOS):
        caminho = ESTUDO / nome
        if not caminho.exists():
            raise SystemExit(f"Arquivo não encontrado: {caminho}")

        texto = limpar_markdown(caminho.read_text(encoding="utf-8"))
        corpo, tokens = converter(texto)
        prefixo = f"d{indice}-"
        corpo = prefixar_ids(corpo, prefixo)

        primeiro_id = tokens[0]["id"] if tokens else "inicio"
        mapa_arquivos[nome] = f"{prefixo}{primeiro_id}"

        documentos.append(
            {
                "nome": nome,
                "rotulo": rotulo,
                "corpo": corpo,
                "tokens": tokens,
                "prefixo": prefixo,
            }
        )

    # Sumário na ordem dos arquivos.
    for documento in documentos:
        entradas_sumario.extend(
            achatar(documento["tokens"], documento["prefixo"])
        )

    # Links entre arquivos .md viram links internos do PDF.
    def trocar_link(match: re.Match) -> str:
        destino = match.group(1).split("#")[0]
        alvo = mapa_arquivos.get(destino)
        if alvo:
            return f'<a href="#{alvo}">'
        return match.group(0)

    for documento in documentos:
        corpo = re.sub(
            r'<a href="([^"]+\.md(?:#[^"]*)?)">',
            trocar_link,
            documento["corpo"],
        )
        partes.append(f'<section class="doc">{corpo}</section>')

    html_final = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>EmprestaLab — Material de estudo</title>
<meta name="author" content="Kaic Fernandes Tavares">
<meta name="description" content="Manual do usuário, manual técnico, exercícios e perguntas de banca do EmprestaLab.">
<meta name="keywords" content="EmprestaLab, PostgreSQL, Express, Node.js, empréstimo, laboratório, UFAM">
</head>
<body>
{montar_capa()}
{montar_sumario(entradas_sumario)}
{''.join(partes)}
</body>
</html>
"""

    # Guarda o HTML ao lado do PDF: ajuda a depurar o layout sem regenerar.
    (ESTUDO / "EmprestaLab-material-de-estudo.html").write_text(
        html_final, encoding="utf-8"
    )

    HTML(string=html_final, base_url=str(ESTUDO)).write_pdf(
        SAIDA,
        stylesheets=[CSS(string=CSS_TEXTO)],
    )

    tamanho_mb = SAIDA.stat().st_size / (1024 * 1024)
    print(f"PDF gerado: {SAIDA}")
    print(f"Tamanho: {tamanho_mb:.1f} MB")
    print(f"Entradas no sumário: {len(entradas_sumario)}")


if __name__ == "__main__":
    main()
