#!/usr/bin/env python3
"""Gera as figuras do projeto (DER em notação de Chen e arquitetura em camadas)."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageChops

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "..", "docs", "img")
LIB = "/usr/share/fonts/truetype/liberation/"
SERIF = LIB + "LiberationSerif-Regular.ttf"
SERIF_B = LIB + "LiberationSerif-Bold.ttf"
SANS = LIB + "LiberationSans-Regular.ttf"
SANS_B = LIB + "LiberationSans-Bold.ttf"
MONO = LIB + "LiberationMono-Regular.ttf"

S = 2  # supersampling


def f(path, size):
    return ImageFont.truetype(path, size * S)


def centro(d, texto, cx, cy, fonte):
    caixa = d.textbbox((0, 0), texto, font=fonte)
    w = caixa[2] - caixa[0]
    h = caixa[3] - caixa[1]
    d.text((cx * S - w / 2 - caixa[0], cy * S - h / 2 - caixa[1]), texto, font=fonte, fill="black")


def caixa(d, cx, cy, w, h, texto, fonte, fundo="white"):
    d.rectangle([(cx - w / 2) * S, (cy - h / 2) * S, (cx + w / 2) * S, (cy + h / 2) * S],
                outline="black", width=2 * S, fill=fundo)
    centro(d, texto, cx, cy, fonte)


def losango(d, cx, cy, w, h, texto, fonte):
    pontos = [(cx * S, (cy - h / 2) * S), ((cx + w / 2) * S, cy * S),
              (cx * S, (cy + h / 2) * S), ((cx - w / 2) * S, cy * S),
              (cx * S, (cy - h / 2) * S)]
    d.polygon(pontos, outline="black", fill="white")
    d.line(pontos, fill="black", width=2 * S, joint="curve")
    centro(d, texto, cx, cy, fonte)


def linha(d, p1, p2):
    d.line([p1[0] * S, p1[1] * S, p2[0] * S, p2[1] * S], fill="black", width=2 * S)


def cardinalidade(d, texto, x, y):
    centro(d, texto, x, y, f(SERIF_B, 18))


def salvar(img, nome):
    os.makedirs(OUT, exist_ok=True)
    # recorta o excesso de branco
    fundo = Image.new("RGB", img.size, "white")
    caixa_conteudo = ImageChops.difference(img, fundo).getbbox()
    if caixa_conteudo:
        m = 40 * S
        x0, y0, x1, y1 = caixa_conteudo
        img = img.crop((max(0, x0 - m), max(0, y0 - m), min(img.width, x1 + m), min(img.height, y1 + m)))
    w, h = img.size
    img = img.resize((w // S, h // S), Image.LANCZOS)
    caminho = os.path.join(OUT, nome)
    img.save(caminho, "PNG", dpi=(300, 300))
    print("gerado:", os.path.normpath(caminho), img.size)


def der():
    W, H = 1200, 820
    img = Image.new("RGB", (W * S, H * S), "white")
    d = ImageDraw.Draw(img)
    ent = f(SERIF, 22)
    rel = f(SERIF, 20)

    USU, EMP, ITE, CAT = (250, 190), (950, 190), (950, 690), (250, 690)
    uw, uh = 240, 96
    ew, eh = 280, 96
    iw, ih = 210, 96
    cw, ch = 260, 96

    # realiza (horizontal)
    linha(d, (USU[0] + uw / 2, USU[1]), (510, 190))
    linha(d, (710, 190), (EMP[0] - ew / 2, EMP[1]))
    # aprova (diagonal inferior)
    linha(d, (USU[0], USU[1] + uh / 2), (515, 330))
    linha(d, (705, 330), (EMP[0] - 40, EMP[1] + eh / 2))
    # refere (vertical direita)
    linha(d, (EMP[0], EMP[1] + eh / 2), (950, 398))
    linha(d, (950, 482), (ITE[0], ITE[1] - ih / 2))
    # pertence (horizontal inferior)
    linha(d, (ITE[0] - iw / 2, ITE[1]), (740, 690))
    linha(d, (520, 690), (CAT[0] + cw / 2, CAT[1]))

    caixa(d, *USU, uw, uh, "Usuário", ent)
    caixa(d, *EMP, ew, eh, "Empréstimo", ent)
    caixa(d, *ITE, iw, ih, "Item", ent)
    caixa(d, *CAT, cw, ch, "Categoria", ent)

    losango(d, 610, 190, 200, 96, "realiza", rel)
    losango(d, 610, 330, 190, 86, "aprova", rel)
    losango(d, 950, 440, 200, 84, "refere", rel)
    losango(d, 630, 690, 220, 90, "pertence", rel)

    cardinalidade(d, "1", 450, 172)
    cardinalidade(d, "N", 765, 172)
    cardinalidade(d, "1", 440, 262)
    cardinalidade(d, "N", 800, 262)
    cardinalidade(d, "N", 968, 330)
    cardinalidade(d, "1", 968, 550)
    cardinalidade(d, "N", 800, 672)
    cardinalidade(d, "1", 455, 672)

    salvar(img, "der.png")


def arquitetura():
    W, H = 1120, 700
    img = Image.new("RGB", (W * S, H * S), "white")
    d = ImageDraw.Draw(img)
    titulo = f(SANS_B, 19)
    corpo = f(SANS, 17)
    pequeno = f(SANS, 15)
    mono = f(MONO, 16)
    fundo = "#f7f9fb"

    caixa(d, 560, 80, 720, 80, "Navegador: HTML5 · CSS3 · JavaScript · Fetch API", corpo)
    linha(d, (560, 120), (560, 200))
    centro(d, "HTTP/JSON", 660, 160, pequeno)

    d.rectangle([230 * S, 200 * S, 890 * S, 400 * S], outline="black", width=2 * S, fill=fundo)
    centro(d, "Servidor Node.js + Express", 560, 228, titulo)
    etapas = ["Rotas", "Middlewares", "Controllers", "Services", "Repositories"]
    for i, e in enumerate(etapas):
        cx = 300 + i * 130
        caixa(d, cx, 300, 112, 56, e, f(SANS, 14), fundo=fundo)
        if i < len(etapas) - 1:
            linha(d, (cx + 56, 300), (cx + 130 - 56, 300))
    centro(d, "validação · autenticação · regras de negócio", 560, 366, pequeno)

    linha(d, (560, 400), (560, 470))
    centro(d, "SQL parametrizado (driver pg)", 715, 435, pequeno)

    d.rectangle([290 * S, 470 * S, 830 * S, 610 * S], outline="black", width=2 * S, fill=fundo)
    centro(d, "PostgreSQL", 560, 502, titulo)
    centro(d, "usuarios · categorias · itens · emprestimos", 560, 545, mono)
    centro(d, "PK · FK · UNIQUE · CHECK · transações", 560, 578, pequeno)

    salvar(img, "arquitetura.png")


def tabela(d, x, y, largura, titulo, campos, fonte_titulo, fonte_campo):
    """Desenha uma tabela do modelo relacional; campos vêm como (nome, marca)."""
    altura_cabecalho = 46
    altura_linha = 34
    altura = altura_cabecalho + altura_linha * len(campos)
    d.rectangle([x * S, y * S, (x + largura) * S, (y + altura) * S],
                outline="black", width=2 * S, fill="white")
    d.rectangle([x * S, y * S, (x + largura) * S, (y + altura_cabecalho) * S],
                outline="black", width=2 * S, fill="#E8EDF2")
    centro(d, titulo, x + largura / 2, y + altura_cabecalho / 2, fonte_titulo)
    for i, (nome, marca) in enumerate(campos):
        topo = y + altura_cabecalho + i * altura_linha
        if i:
            d.line([x * S, topo * S, (x + largura) * S, topo * S], fill="#BBBBBB", width=1 * S)
        texto = nome
        d.text(((x + 16) * S, (topo + 9) * S), texto, font=fonte_campo, fill="black")
        if marca:
            caixa_marca = d.textbbox((0, 0), marca, font=fonte_campo)
            largura_marca = caixa_marca[2] - caixa_marca[0]
            d.text(((x + largura - 16) * S - largura_marca, (topo + 9) * S),
                   marca, font=fonte_campo, fill="#444444")
    return (x, y, x + largura, y + altura)


ALTURA_CABECALHO = 46
ALTURA_LINHA = 34


def centro_linha(box, indice):
    """Coordenada y do centro da linha de campo indicada."""
    return box[1] + ALTURA_CABECALHO + indice * ALTURA_LINHA + ALTURA_LINHA / 2


def modelo_relacional():
    W, H = 1000, 890
    img = Image.new("RGB", (W * S, H * S), "white")
    d = ImageDraw.Draw(img)
    titulo = f(SERIF_B, 24)
    campo = f(SERIF, 22)
    rotulo = f(SERIF_B, 20)

    usuarios = tabela(d, 20, 40, 330, "usuarios", [
        ("id", "PK"), ("nome", ""), ("email", "UNIQUE"), ("senha_hash", ""),
        ("perfil", ""), ("criado_em", "")], titulo, campo)

    emprestimos = tabela(d, 560, 40, 420, "emprestimos", [
        ("id", "PK"), ("usuario_id", "FK"), ("item_id", "FK"), ("aprovador_id", "FK"),
        ("data_solicitacao", ""), ("data_retirada", ""), ("data_prevista", ""),
        ("data_devolucao", ""), ("status", ""), ("observacao", "")], titulo, campo)

    itens = tabela(d, 560, 500, 420, "itens", [
        ("id", "PK"), ("nome", ""), ("descricao", ""), ("categoria_id", "FK"),
        ("localizacao", ""), ("quantidade_total", ""), ("estado", ""),
        ("ativo", ""), ("criado_em", "")], titulo, campo)

    categorias = tabela(d, 20, 602, 330, "categorias", [
        ("id", "PK"), ("nome", "UNIQUE"), ("descricao", "")], titulo, campo)

    def conectar(p1, p2, texto, deslocamento=0, deslocamento_x=0):
        d.line([p1[0] * S, p1[1] * S, p2[0] * S, p2[1] * S], fill="black", width=2 * S)
        mx = (p1[0] + p2[0]) / 2 + deslocamento_x
        my = (p1[1] + p2[1]) / 2 + deslocamento
        d.rectangle([(mx - 46) * S, (my - 17) * S, (mx + 46) * S, (my + 17) * S],
                    fill="white")
        centro(d, texto, mx, my, rotulo)

    # usuarios (solicitante) 1:N emprestimos
    conectar((usuarios[2], centro_linha(usuarios, 0) - 12),
             (emprestimos[0], centro_linha(emprestimos, 1)), "1 : N", -2)
    # usuarios (aprovador) 1:N emprestimos
    conectar((usuarios[2], centro_linha(usuarios, 1) + 12),
             (emprestimos[0], centro_linha(emprestimos, 3)), "1 : N", 2)
    # itens 1:N emprestimos
    x_meio = (emprestimos[0] + emprestimos[2]) / 2
    conectar((x_meio, emprestimos[3]), (x_meio, itens[1]), "1 : N", deslocamento_x=70)
    # categorias 1:N itens
    conectar((categorias[2], centro_linha(categorias, 0)),
             (itens[0], centro_linha(itens, 3)), "1 : N")

    salvar(img, "modelo-relacional.png")


if __name__ == "__main__":
    der()
    modelo_relacional()
    arquitetura()
