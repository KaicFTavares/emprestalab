# EmprestaLab

Sistema web de gestão de empréstimos de componentes e equipamentos de laboratório do ICET/UFAM.
Trabalho final da disciplina de Programação Web — Prof. Antônio Alberto — Kaic Fernandes Tavares (22351495).

## Estrutura

```
emprestalab/
├── docs/
│   ├── 00-descoberta.md        descoberta do problema, personas e decisões
│   ├── 01-proposta.md          proposta (fonte do documento ABNT)
│   ├── 01-proposta.pdf         proposta em formato ABNT (capa, folha de rosto, resumo, sumário)
│   ├── 01-proposta.docx        mesma proposta em Word
│   ├── 01-mensagem-envio.md    mensagens para envio ao professor
│   └── img/                    figuras geradas (DER, modelo relacional, arquitetura)
└── tools/
    ├── diagramas.py            gera der.png, modelo-relacional.png e arquitetura.png
    └── abnt.py                 converte o Markdown em PDF/DOCX no padrão ABNT
```

## Como regenerar

As figuras:

```bash
cd tools && python3 diagramas.py
```

O documento (exige LibreOffice instalado):

```bash
cd tools && python3 abnt.py ../docs/01-proposta.md
```

O script `abnt.py` monta capa, folha de rosto, resumo, sumário automático, cabeçalho com
numeração de página, figuras e quadros numerados com fonte, e faz uma verificação de
paginação para não deixar legenda de quadro isolada no fim da página.

## Sintaxe aceita no Markdown

- front matter com `titulo`, `subtitulo`, `autor`, `matricula`, `curso`, `disciplina`,
  `professor`, `cidade`, `ano`, `natureza`, `resumo` e `palavras_chave`;
- `## ` e `### ` para seções e subseções (entram no sumário);
- `[figura: Legenda](img/arquivo.png)` para figura numerada;
- `[quadro: Legenda | 20,40,40]` para nomear a próxima tabela, com a proporção das colunas;
- `\newpage` para quebra de página manual.
