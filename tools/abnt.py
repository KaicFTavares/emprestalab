#!/usr/bin/env python3
"""
Converte um arquivo Markdown em documento acadêmico ABNT (DOCX + PDF).

Uso:
    python3 abnt.py ../docs/01-proposta.md

Formato aceito no Markdown:
    front matter (---) com titulo, subtitulo, autor, matricula, curso,
    disciplina, professor, cidade, ano, natureza, resumo, palavras_chave
    ## TÍTULO DE SEÇÃO      -> Heading 1 (entra no sumário)
    ### Subtítulo           -> Heading 2 (entra no sumário)
    parágrafos, listas com "- ", tabelas com "|", citação com "> "
    [figura: Legenda](img/arquivo.png)  -> figura numerada
    [quadro: Legenda]                    -> legenda do próximo quadro
    ```...```                            -> bloco monoespaçado
    \\newpage                              -> quebra de página
"""
import os
import re
import subprocess
import sys
import tempfile
import time

import uno
from com.sun.star.awt.FontSlant import ITALIC as SLANT_ITALIC, NONE as SLANT_NONE
from com.sun.star.beans import PropertyValue
from com.sun.star.style.BreakType import PAGE_BEFORE
from com.sun.star.text.ControlCharacter import LINE_BREAK, PARAGRAPH_BREAK
from com.sun.star.text.TextContentAnchorType import AS_CHARACTER

LIB = "/usr/share/fonts/truetype/liberation/"
FONTE = "Liberation Serif"
FONTE_MONO = "Liberation Mono"
TAM = 12.0
TAM_TABELA = 10.0
TAM_LEGENDA = 10.0
PORT = 2003

ALINHA = {"left": 0, "right": 1, "block": 2, "center": 3}


# --------------------------------------------------------------------------- #
# conexão com o LibreOffice
# --------------------------------------------------------------------------- #
def conectar():
    local = uno.getComponentContext()
    resolver = local.ServiceManager.createInstanceWithContext(
        "com.sun.star.bridge.UnoUrlResolver", local)
    for _ in range(60):
        try:
            ctx = resolver.resolve(
                f"uno:socket,host=localhost,port={PORT};urp;StarOffice.ComponentContext")
            return ctx
        except Exception:
            time.sleep(0.5)
    raise SystemExit("não foi possível conectar ao LibreOffice")


def iniciar_servidor():
    return subprocess.Popen(
        ["soffice", "--headless", "--invisible", "--norestore",
         f"--accept=socket,host=localhost,port={PORT};urp;"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


# --------------------------------------------------------------------------- #
# markdown -> blocos
# --------------------------------------------------------------------------- #
def front_matter(texto):
    dados = {}
    if not texto.startswith("---"):
        return dados, texto
    fim = texto.find("\n---", 3)
    bloco = texto[3:fim].strip("\n")
    corpo = texto[fim + 4:].lstrip("\n")
    chave = None
    for linha in bloco.splitlines():
        if re.match(r"^\s+\S", linha) and chave:
            dados[chave] += " " + linha.strip()
            continue
        if ":" in linha:
            chave, valor = linha.split(":", 1)
            chave = chave.strip()
            dados[chave] = valor.strip()
    return dados, corpo


INLINE = re.compile(r"(\*\*.+?\*\*|\*[^*]+\*|`[^`]+`)")


def blocos(corpo):
    saida = []
    linhas = corpo.splitlines()
    i = 0
    while i < len(linhas):
        linha = linhas[i]
        s = linha.strip()

        if not s:
            i += 1
            continue

        if s == "\\newpage":
            saida.append(("quebra",))
            i += 1
            continue

        if s.startswith("```"):
            i += 1
            codigo = []
            while i < len(linhas) and not linhas[i].strip().startswith("```"):
                codigo.append(linhas[i])
                i += 1
            i += 1
            saida.append(("codigo", "\n".join(codigo)))
            continue

        m = re.match(r"^\[figura:\s*(.+?)\]\((.+?)\)\s*$", s)
        if m:
            saida.append(("figura", m.group(1), m.group(2)))
            i += 1
            continue

        m = re.match(r"^\[quadro:\s*(.+?)\]\s*$", s)
        if m:
            partes = [p.strip() for p in m.group(1).split("|")]
            larguras = None
            if len(partes) > 1:
                try:
                    larguras = [int(v) for v in partes[1].replace(" ", "").split(",")]
                except ValueError:
                    larguras = None
            saida.append(("legenda_quadro", partes[0], larguras))
            i += 1
            continue

        if s.startswith("## "):
            saida.append(("h1", s[3:].strip()))
            i += 1
            continue

        if s.startswith("### "):
            saida.append(("h2", s[4:].strip()))
            i += 1
            continue

        if s.startswith("|"):
            linhas_tab = []
            while i < len(linhas) and linhas[i].strip().startswith("|"):
                linhas_tab.append(linhas[i].strip())
                i += 1
            linhas_tab = [l for l in linhas_tab if not re.match(r"^\|[\s:|-]+\|$", l)]
            tabela = [[c.strip() for c in l.strip("|").split("|")] for l in linhas_tab]
            saida.append(("tabela", tabela))
            continue

        if s.startswith("- "):
            itens = []
            while i < len(linhas) and linhas[i].strip().startswith("- "):
                itens.append(linhas[i].strip()[2:].strip())
                i += 1
            saida.append(("lista", itens))
            continue

        if s.startswith(">"):
            citacao = []
            while i < len(linhas) and linhas[i].strip().startswith(">"):
                citacao.append(linhas[i].strip().lstrip(">").strip())
                i += 1
            saida.append(("citacao", " ".join(citacao)))
            continue

        # parágrafo
        paragrafo = [s]
        i += 1
        while i < len(linhas) and linhas[i].strip() and not re.match(
                r"^(#|- |\||>|```|\\newpage|\[figura:|\[quadro:)", linhas[i].strip()):
            paragrafo.append(linhas[i].strip())
            i += 1
        saida.append(("p", " ".join(paragrafo)))
    return saida


# --------------------------------------------------------------------------- #
# montagem do documento
# --------------------------------------------------------------------------- #
class Documento:
    def __init__(self, doc):
        self.doc = doc
        self.cursor = doc.getText().createTextCursor()
        self.cursor.gotoEnd(False)
        self.n_figura = 0
        self.n_quadro = 0
        self.quebra_pendente = None
        self.legenda_pendente = None

    # --- utilidades ------------------------------------------------------- #
    def _novo_cursor(self, estilo=None, alinha=None, recuo=0, primeira_linha=0,
                     espacamento=150, antes=0, depois=0, fonte=None, tamanho=None,
                     negrito=None, manter_proximo=None):
        c = self.doc.getText().createTextCursor()
        c.gotoEnd(False)
        if self.quebra_pendente:
            estilo_pagina, quebrar = self.quebra_pendente
            if quebrar:
                c.BreakType = PAGE_BEFORE
            if estilo_pagina:
                c.PageDescName = estilo_pagina
            self.quebra_pendente = None
        if estilo:
            c.ParaStyleName = estilo
        c.ParaAdjust = ALINHA.get(alinha, 2)
        c.ParaLeftMargin = recuo
        c.ParaRightMargin = 0
        c.ParaFirstLineIndent = primeira_linha
        c.ParaTopMargin = antes
        c.ParaBottomMargin = depois
        esp = uno.createUnoStruct("com.sun.star.style.LineSpacing")
        esp.Mode = 0
        esp.Height = espacamento
        c.ParaLineSpacing = esp
        c.CharFontName = fonte or FONTE
        c.CharHeight = tamanho or TAM
        c.CharWeight = 150.0 if negrito else 100.0
        if manter_proximo is not None:
            try:
                c.ParaKeepWithNext = bool(manter_proximo)
            except Exception:
                pass
        return c

    def _inline(self, cursor, texto):
        peso_base = cursor.CharWeight or 100.0
        altura_base = cursor.CharHeight or TAM
        fonte_base = cursor.CharFontName or FONTE
        for parte in INLINE.split(texto):
            if not parte:
                continue
            if parte.startswith("**") and parte.endswith("**") and len(parte) > 4:
                cursor.CharWeight = 150.0
                self.doc.getText().insertString(cursor, parte[2:-2], False)
                cursor.CharWeight = peso_base
            elif parte.startswith("*") and parte.endswith("*") and len(parte) > 2:
                cursor.CharPosture = SLANT_ITALIC
                self.doc.getText().insertString(cursor, parte[1:-1], False)
                cursor.CharPosture = SLANT_NONE
            elif parte.startswith("`") and parte.endswith("`") and len(parte) > 2:
                cursor.CharFontName = FONTE_MONO
                cursor.CharHeight = altura_base - 1.5
                self.doc.getText().insertString(cursor, parte[1:-1], False)
                cursor.CharFontName = fonte_base
                cursor.CharHeight = altura_base
            else:
                cursor.CharWeight = peso_base
                self.doc.getText().insertString(cursor, parte, False)

    def paragrafo(self, texto, **kw):
        c = self._novo_cursor(**kw)
        self._inline(c, texto)
        self.doc.getText().insertControlCharacter(
            c, PARAGRAPH_BREAK, False)

    def vazio(self, quantidade=1):
        for _ in range(quantidade):
            c = self._novo_cursor()
            self.doc.getText().insertControlCharacter(
                c, PARAGRAPH_BREAK, False)

    def quebrar(self, estilo_pagina=None, quebrar=True):
        self.quebra_pendente = (estilo_pagina, quebrar)

    # --- elementos -------------------------------------------------------- #
    def titulo(self, texto, nivel=1):
        if nivel == 1:
            self.paragrafo(texto, estilo="Heading 1", alinha="left",
                           espacamento=150, antes=600, depois=300,
                           tamanho=TAM, negrito=True)
        else:
            self.paragrafo(texto, estilo="Heading 2", alinha="left",
                           espacamento=150, antes=400, depois=200,
                           tamanho=TAM, negrito=True)

    def lista(self, itens):
        for item in itens:
            c = self._novo_cursor(alinha="block", recuo=1250, primeira_linha=-635)
            self.doc.getText().insertString(c, "•\t", False)
            self._inline(c, item)
            self.doc.getText().insertControlCharacter(
                c, PARAGRAPH_BREAK, False)

    def citacao(self, texto):
        self.paragrafo(texto, alinha="block", recuo=4000, espacamento=100,
                       tamanho=TAM - 2, antes=200, depois=200)

    def codigo(self, texto):
        for linha in texto.splitlines() or [""]:
            self.paragrafo(linha.replace("\t", "    "), alinha="left", recuo=500,
                           espacamento=100, fonte=FONTE_MONO, tamanho=9)

    def figura(self, legenda, caminho):
        """Figura, legenda e fonte em um único parágrafo, para não se separarem."""
        self.n_figura += 1
        base = os.path.dirname(self.arquivo_md)
        caminho_abs = os.path.abspath(os.path.join(base, caminho))

        c = self._novo_cursor(alinha="center", espacamento=100, antes=300, depois=300)
        grafico = self.doc.createInstance("com.sun.star.text.TextGraphicObject")
        grafico.GraphicURL = uno.systemPathToFileUrl(caminho_abs)
        grafico.AnchorType = AS_CHARACTER
        self.doc.getText().insertTextContent(c, grafico, False)
        w0, h0 = grafico.Width, grafico.Height
        grafico.Width = 15000
        grafico.Height = int(15000 * h0 / max(1, w0))
        try:
            c.ParaKeepTogether = True
        except Exception:
            pass

        c.CharHeight = TAM_LEGENDA
        self.doc.getText().insertControlCharacter(c, LINE_BREAK, False)
        self.doc.getText().insertString(c, f"Figura {self.n_figura} — {legenda}", False)
        self.doc.getText().insertControlCharacter(c, LINE_BREAK, False)
        self.doc.getText().insertString(c, "Fonte: elaborado pelo autor (2026).", False)
        self.doc.getText().insertControlCharacter(c, PARAGRAPH_BREAK, False)

    def tabela(self, dados):
        if not dados:
            return
        n_linhas = len(dados)
        n_colunas = max(len(l) for l in dados)
        dados = [l + [""] * (n_colunas - len(l)) for l in dados]

        larguras = None
        if self.legenda_pendente:
            legenda, larguras = self.legenda_pendente
            self.n_quadro += 1
            self.paragrafo(f"Quadro {self.n_quadro} — {legenda}", alinha="center",
                           espacamento=100, tamanho=TAM_LEGENDA, antes=300, depois=60,
                           manter_proximo=True)
            self.legenda_pendente = None

        c = self._novo_cursor(alinha="left", espacamento=100, antes=60, depois=60)
        tabela = self.doc.createInstance("com.sun.star.text.TextTable")
        tabela.initialize(n_linhas, n_colunas)
        self.doc.getText().insertTextContent(c, tabela, False)
        tabela.IsWidthRelative = False
        tabela.Width = 16000
        try:
            tabela.Split = True
        except Exception:
            pass
        try:
            tabela.HeaderRowCount = 1
            tabela.RepeatHeadline = True
        except Exception as erro:
            print("aviso: cabecalho repetido nao aplicado:", erro)

        pesos = list(larguras) if (larguras and len(larguras) == n_colunas) else [1] * n_colunas
        try:
            soma_relativa = float(tabela.TableColumnRelativeSum) or 16000.0
        except Exception:
            soma_relativa = 16000.0
        total_pesos = float(sum(pesos))
        separadores = []
        acumulado = 0.0
        for peso in pesos[:-1]:
            acumulado += peso / total_pesos
            sep = uno.createUnoStruct("com.sun.star.text.TableColumnSeparator")
            sep.Position = int(round(acumulado * soma_relativa))
            sep.IsVisible = True
            separadores.append(sep)
        try:
            tabela.TableColumnSeparators = tuple(separadores)
        except Exception as erro:
            print("aviso: largura das colunas nao aplicada:", erro)

        linha = uno.createUnoStruct("com.sun.star.table.BorderLine")
        linha.Color = 0x666666
        linha.OuterLineWidth = 8

        for r, conteudo in enumerate(dados):
            for col, texto in enumerate(conteudo):
                celula = tabela.getCellByPosition(col, r)
                celula.setString(texto)
                celula.BackColor = 0xEAF0F5 if r == 0 else 0xFFFFFF
                for lado in ("TopBorder", "BottomBorder", "LeftBorder", "RightBorder"):
                    celula.setPropertyValue(lado, linha)
                cc = celula.createTextCursor()
                cc.gotoStart(False)
                cc.gotoEnd(True)
                cc.CharFontName = FONTE
                cc.CharHeight = TAM_TABELA
                cc.CharWeight = 150.0 if r == 0 else 100.0
                cc.ParaAdjust = 3 if r == 0 else 0
                cc.ParaFirstLineIndent = 0
                cc.ParaLeftMargin = 120
                cc.ParaRightMargin = 120
                esp = uno.createUnoStruct("com.sun.star.style.LineSpacing")
                esp.Mode = 0
                esp.Height = 100
                cc.ParaLineSpacing = esp
                cc.ParaTopMargin = 100
                cc.ParaBottomMargin = 100

        self.paragrafo("Fonte: elaborado pelo autor (2026).", alinha="center",
                       espacamento=100, tamanho=TAM_LEGENDA, antes=60, depois=300)


def configurar_paginas(doc):
    estilos = doc.getStyleFamilies().getByName("PageStyles")
    padrao = estilos.getByName("Standard")
    padrao.Width = 21000
    padrao.Height = 29700
    padrao.LeftMargin = 3000
    padrao.RightMargin = 2000
    padrao.TopMargin = 3000
    padrao.BottomMargin = 2000
    padrao.HeaderIsOn = True
    padrao.HeaderHeight = 1200
    padrao.HeaderBodyDistance = 700

    cabecalho = padrao.HeaderText
    c = cabecalho.createTextCursor()
    c.gotoEnd(False)
    c.ParaAdjust = 1
    c.CharFontName = FONTE
    c.CharHeight = 10
    campo = doc.createInstance("com.sun.star.text.TextField.PageNumber")
    # O sumário usa a contagem física das páginas. Manter o mesmo valor no
    # cabeçalho evita que a INTRODUCTION e os apêndices apareçam com números
    # diferentes no texto e no índice. As páginas pré-textuais não exibem o
    # campo porque usam o estilo "First Page".
    campo.Offset = 0
    try:
        campo.NumberingType = 4  # com.sun.star.style.NumberingType.ARABIC
    except Exception as erro:
        print("aviso: numeracao:", erro)
    cabecalho.insertTextContent(c, campo, False)

    primeira = estilos.getByName("First Page")
    primeira.Width = 21000
    primeira.Height = 29700
    primeira.LeftMargin = 3000
    primeira.RightMargin = 2000
    primeira.TopMargin = 3000
    primeira.BottomMargin = 2000
    primeira.HeaderIsOn = False

    para = doc.getStyleFamilies().getByName("ParagraphStyles")
    base = para.getByName("Standard")
    base.CharFontName = FONTE
    base.CharHeight = TAM
    base.ParaAdjust = 2
    esp = uno.createUnoStruct("com.sun.star.style.LineSpacing")
    esp.Mode = 0
    esp.Height = 150
    base.ParaLineSpacing = esp
    base.ParaFirstLineIndent = 1250
    base.ParaTopMargin = 0
    base.ParaBottomMargin = 0

    for nome in ("Contents Heading", "Contents 1", "Contents 2", "Contents 3"):
        try:
            item = para.getByName(nome)
        except Exception:
            continue
        item.CharFontName = FONTE
        item.ParaFirstLineIndent = 0
        if nome == "Contents Heading":
            item.CharHeight = TAM
            item.CharWeight = 150.0
            item.ParaAdjust = 3
            item.ParaTopMargin = 200
            item.ParaBottomMargin = 600
        else:
            item.CharHeight = 10
            item.ParaAdjust = 0
            item.ParaTopMargin = 0
            item.ParaBottomMargin = 0
            esp_indice = uno.createUnoStruct("com.sun.star.style.LineSpacing")
            esp_indice.Mode = 0
            esp_indice.Height = 100
            item.ParaLineSpacing = esp_indice

    for nome, antes, depois in (("Heading 1", 600, 300), ("Heading 2", 400, 200)):
        h = para.getByName(nome)
        h.CharFontName = FONTE
        h.CharHeight = TAM
        h.CharWeight = 150.0
        h.ParaFirstLineIndent = 0
        h.ParaTopMargin = antes
        h.ParaBottomMargin = depois
        h.ParaAdjust = 0
        h.ParaKeepTogether = True


def _logo_celula(doc, celula, caminho):
    """Insere uma imagem de marca em uma célula da tabela, centralizada."""
    cursor = celula.createTextCursor()
    cursor.gotoEnd(False)
    cursor.ParaAdjust = 3  # center
    cursor.ParaFirstLineIndent = 0
    cursor.ParaLeftMargin = 0
    cursor.ParaRightMargin = 0
    grafico = doc.createInstance("com.sun.star.text.TextGraphicObject")
    grafico.GraphicURL = uno.systemPathToFileUrl(caminho)
    grafico.AnchorType = AS_CHARACTER
    # insere antes de ler o tamanho: o LibreOffice só preenche Width/Height
    # reais após o gráfico estar anexado ao documento
    celula.insertTextContent(cursor, grafico, False)
    w0, h0 = grafico.Width, grafico.Height
    grafico.Height = 2100
    grafico.Width = int(2100 * w0 / max(1, h0))


def logos(doc, meta, d):
    """Insere as marcas institucionais nas laterais da capa (UFAM esquerda, ICET direita),
    com o espaço central vazio para os textos ficarem abaixo, centralizados."""
    caminhos = {}
    for chave, posicao in (("logo_ufam", 0), ("logo_icet", 2)):
        valor = (meta.get(chave) or "").strip()
        if not valor:
            continue
        base = os.path.dirname(d.arquivo_md)
        caminho = os.path.abspath(os.path.join(base, valor))
        if os.path.exists(caminho):
            caminhos[posicao] = caminho
        else:
            print("aviso: logo não encontrado:", caminho)
    if not caminhos:
        return

    c = d._novo_cursor(alinha="center", espacamento=100, depois=100)
    tabela = doc.createInstance("com.sun.star.text.TextTable")
    tabela.initialize(1, 3)  # 3 colunas: logo | vazio | logo
    doc.getText().insertTextContent(c, tabela, False)
    tabela.IsWidthRelative = False
    tabela.Width = 16000
    try:
        tabela.Split = False
    except Exception:
        pass

    sem = uno.createUnoStruct("com.sun.star.table.BorderLine")
    sem.Color = 0xFFFFFF
    sem.OuterLineWidth = 0

    larguras = [4000, 8000, 4000]  # esquerda, centro, direita
    try:
        separadores = []
        acumulado = 0.0
        total = float(sum(larguras))
        for peso in larguras[:-1]:
            acumulado += peso / total
            sep = uno.createUnoStruct("com.sun.star.text.TableColumnSeparator")
            sep.Position = int(round(acumulado * 16000.0))
            sep.IsVisible = True
            separadores.append(sep)
        tabela.TableColumnSeparators = tuple(separadores)
    except Exception:
        pass

    for i in range(3):
        celula = tabela.getCellByPosition(i, 0)
        for lado in ("TopBorder", "BottomBorder", "LeftBorder", "RightBorder"):
            celula.setPropertyValue(lado, sem)
        if i in caminhos:
            _logo_celula(doc, celula, caminhos[i])

    d.vazio(1)


def capa(doc, meta, d):
    d.quebrar("First Page", quebrar=False)
    logos(doc, meta, d)
    d.paragrafo("UNIVERSIDADE FEDERAL DO AMAZONAS – UFAM", alinha="center", espacamento=100, negrito=True)
    d.paragrafo("INSTITUTO DE CIÊNCIAS EXATAS E TECNOLOGIA – ICET", alinha="center", espacamento=100, negrito=True)
    d.paragrafo("CURSO DE ENGENHARIA DE SOFTWARE", alinha="center", espacamento=100)
    d.vazio(1)
    d.paragrafo(f"DISCIPLINA DE {meta.get('disciplina', '').upper()}", alinha="center", espacamento=100)
    d.paragrafo(meta.get("professor", "").upper(), alinha="center", espacamento=100)
    d.vazio(4)
    d.paragrafo(meta.get("autor", ""), alinha="center", espacamento=100)
    if meta.get("matricula"):
        d.paragrafo(f"Matrícula: {meta.get('matricula', '')}", alinha="center", espacamento=100)
    d.vazio(3)
    d.paragrafo(meta.get("titulo", "").upper(), alinha="center", espacamento=100,
                tamanho=16, negrito=True)
    d.paragrafo(meta.get("subtitulo", ""), alinha="center", espacamento=100, tamanho=13)
    d.vazio(6)
    d.paragrafo(meta.get("cidade", ""), alinha="center", espacamento=100)
    d.paragrafo(meta.get("ano", ""), alinha="center", espacamento=100)


def folha_rosto(doc, meta, d):
    d.quebrar("First Page", quebrar=True)
    d.paragrafo(meta.get("autor", ""), alinha="center", espacamento=100)
    if meta.get("matricula"):
        d.paragrafo(f"Matrícula: {meta.get('matricula', '')}", alinha="center", espacamento=100)
    d.vazio(3)
    d.paragrafo(meta.get("titulo", "").upper(), alinha="center", espacamento=100,
                tamanho=16, negrito=True)
    d.paragrafo(meta.get("subtitulo", ""), alinha="center", espacamento=100, tamanho=13)
    d.vazio(4)
    d.paragrafo(meta.get("natureza", ""), alinha="block", recuo=8000,
                espacamento=100, tamanho=TAM)
    d.vazio(5)
    d.paragrafo(meta.get("cidade", ""), alinha="center", espacamento=100)
    d.paragrafo(meta.get("ano", ""), alinha="center", espacamento=100)


def resumo(doc, meta, d):
    d.quebrar("First Page", quebrar=True)
    d.paragrafo("RESUMO", alinha="center", espacamento=100, antes=200, depois=600,
                negrito=True)
    d.paragrafo(meta.get("resumo", ""), alinha="block", espacamento=100,
                primeira_linha=0)
    d.vazio(1)
    d.paragrafo("**Palavras-chave:** " + meta.get("palavras_chave", ""),
                alinha="block", espacamento=100, primeira_linha=0)


def sumario(doc, d):
    d.quebrar("First Page", quebrar=True)
    indice = doc.createInstance("com.sun.star.text.ContentIndex")
    indice.Title = "SUMÁRIO"
    indice.CreateFromOutline = True
    indice.Level = 2
    indice.IsProtected = False
    c = d._novo_cursor(alinha="left", espacamento=100)
    doc.getText().insertTextContent(c, indice, False)
    return indice


def legendas_previstas(conteudo):
    """Numera as legendas de quadro na ordem em que aparecem."""
    mapa = []
    numero = 0
    for i, bloco in enumerate(conteudo):
        if bloco[0] == "legenda_quadro":
            numero += 1
            mapa.append((numero, i, bloco[1]))
    return mapa


def paginas_do_pdf(caminho):
    saida = subprocess.run(["pdftotext", "-layout", caminho, "-"],
                           capture_output=True, text=True).stdout
    paginas = []
    for pagina in saida.split("\f"):
        linhas = [l.strip() for l in pagina.splitlines() if l.strip()]
        if linhas:
            paginas.append([l for l in linhas if not l.isdigit()])
    return paginas


def detectar_orfas(pdf, legendas):
    """Encontra legendas de quadro isoladas no fim da página."""
    paginas = paginas_do_pdf(pdf)
    orfas = set()
    for numero, indice, legenda in legendas:
        alvo = f"Quadro {numero} — {legenda}"[:45]
        for pagina in paginas:
            posicoes = [i for i, linha in enumerate(pagina) if linha.startswith(alvo)]
            if posicoes:
                if posicoes[-1] >= len(pagina) - 2:
                    orfas.add(indice)
                break
    for p in range(1, len(paginas)):
        if paginas[p][0].startswith("Fonte: elaborado pelo autor"):
            for numero, indice, legenda in legendas:
                alvo = f"Quadro {numero} — {legenda}"[:45]
                if any(l.startswith(alvo) for l in paginas[p - 1]):
                    orfas.add(indice)
    return orfas


def montar(desktop, meta, conteudo, entrada, quebras, pdf, docx=None):
    doc = desktop.loadComponentFromURL("private:factory/swriter", "_blank", 0, ())
    try:
        prop = doc.getDocumentProperties()
        prop.Title = meta.get("titulo", "")
        prop.Author = meta.get("autor", "")
        prop.Subject = meta.get("subtitulo", "")

        configurar_paginas(doc)
        d = Documento(doc)
        d.arquivo_md = entrada
        d.quebrar("First Page", quebrar=False)

        capa(doc, meta, d)
        folha_rosto(doc, meta, d)
        resumo(doc, meta, d)
        indice = sumario(doc, d)

        d.quebrar("Standard", quebrar=True)
        em_referencias = False
        for i, bloco in enumerate(conteudo):
            tipo = bloco[0]
            if i in quebras:
                d.quebrar("Standard", quebrar=True)
            if tipo == "h1":
                em_referencias = bloco[1].strip().upper().startswith("REFER")
                d.titulo(bloco[1], 1)
            elif tipo == "h2":
                d.titulo(bloco[1], 2)
            elif tipo == "p":
                if em_referencias:
                    d.paragrafo(bloco[1], alinha="left", recuo=500,
                                primeira_linha=-500, espacamento=100,
                                depois=300)
                else:
                    d.paragrafo(bloco[1], alinha="block", primeira_linha=1250)
            elif tipo == "lista":
                d.lista(bloco[1])
            elif tipo == "citacao":
                d.citacao(bloco[1])
            elif tipo == "codigo":
                d.codigo(bloco[1])
            elif tipo == "figura":
                d.figura(bloco[1], bloco[2])
            elif tipo == "legenda_quadro":
                d.legenda_pendente = (bloco[1], bloco[2])
            elif tipo == "tabela":
                d.tabela(bloco[1])
            elif tipo == "quebra":
                d.quebrar("Standard", quebrar=True)

        doc.refresh()
        try:
            indice.update()
        except Exception as erro:
            print("aviso: sumário não atualizado:", erro)
        doc.refresh()

        def prop_filtro(nome):
            p = PropertyValue()
            p.Name = "FilterName"
            p.Value = nome
            return p

        doc.storeToURL(uno.systemPathToFileUrl(pdf),
                       (prop_filtro("writer_pdf_Export"),))
        if docx:
            doc.storeToURL(uno.systemPathToFileUrl(docx),
                           (prop_filtro("MS Word 2007 XML"),))
    finally:
        doc.close(False)


def main():
    if len(sys.argv) < 2:
        raise SystemExit("uso: python3 abnt.py arquivo.md")
    entrada = os.path.abspath(sys.argv[1])
    base, _ = os.path.splitext(entrada)

    with open(entrada, encoding="utf-8") as fh:
        texto = fh.read()
    meta, corpo = front_matter(texto)
    conteudo = blocos(corpo)
    legendas = legendas_previstas(conteudo)

    proc = iniciar_servidor()
    try:
        ctx = conectar()
        desktop = ctx.ServiceManager.createInstanceWithContext(
            "com.sun.star.frame.Desktop", ctx)

        quebras = set()
        previa = os.path.join(tempfile.gettempdir(), "abnt_previa.pdf")
        for _ in range(4):
            montar(desktop, meta, conteudo, entrada, quebras, previa)
            novas = detectar_orfas(previa, legendas) - quebras
            if not novas:
                break
            quebras |= novas

        montar(desktop, meta, conteudo, entrada, quebras,
               base + ".pdf", base + ".docx")
        print("gerado:", base + ".pdf")
        print("gerado:", base + ".docx")
        desktop.terminate()
    finally:
        try:
            proc.wait(timeout=20)
        except Exception:
            proc.kill()


if __name__ == "__main__":
    main()
