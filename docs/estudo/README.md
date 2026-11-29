# Manual de estudo — EmprestaLab

Este material existe para uma coisa só: **fazer você entender o sistema a ponto de defendê-lo sem decorar**. Ele não substitui o código, mas diz onde olhar, o que importa e por quê.

> **Como usar:** leia na ordem. Cada arquivo começa simples e termina avançado. Não pule os exercícios — eles são a parte que realmente fixa.

> **PDF para leitura:** [EmprestaLab-material-de-estudo.pdf](EmprestaLab-material-de-estudo.pdf) — o material inteiro em um arquivo de 108 páginas, com capa, sumário clicável, imagens e marcadores de navegação.

---

## Os quatro arquivos

| Arquivo | O que é | Quando ler |
|---|---|---|
| [01 — Manual do usuário](01-manual-do-usuario.md) | O sistema visto por fora: cada tela, cada botão, cada mensagem de erro | Primeiro. É o que a banca vê na demonstração |
| [02 — Manual técnico](02-manual-tecnico.md) | O sistema visto por dentro: camadas, SQL, sessão, regras, deploy | Depois. É onde estão as perguntas difíceis |
| [03 — Exercícios](03-exercicios.md) | 40 exercícios com resposta comentada, do "abrir o navegador" ao "explicar o SQL" | Junto com a leitura, um bloco por dia |
| [04 — Perguntas da banca](04-perguntas-da-banca.md) | 34 perguntas prováveis, com resposta curta, resposta longa e o que **não** dizer | Na véspera e no dia |

---

## O plano de 7 dias

Se você tem uma semana, este é o recorte que funciona.

| Dia | O que fazer | Tempo |
|---|---|---|
| 1 | Ler o manual do usuário inteiro e usar o sistema como aluno | 1h |
| 2 | Usar o sistema como administrador e fazer os exercícios 1–10 | 1h |
| 3 | Manual técnico, níveis 1 a 5 (visão geral, entrada, rotas, serviços, banco) | 1h30 |
| 4 | Manual técnico, níveis 6 a 10 (sessão, autorização, catálogo, disponibilidade, estados) | 1h30 |
| 5 | Manual técnico, níveis 11 a 16 + exercícios 11–30 | 1h30 |
| 6 | Perguntas da banca: responder em voz alta, sem olhar | 1h |
| 7 | Ensaio da demonstração de 5 minutos, cronometrado, duas vezes | 40min |

Se você tem só um dia: leia o capítulo **"As cinco ideias que sustentam o sistema"** (abaixo), depois os blocos **"Se te perguntarem"** do manual técnico e as 10 primeiras perguntas da banca (marcadas com ★).

---

## As cinco ideias que sustentam o sistema

Se a banca te acordar de madrugada e você só puder lembrar de cinco coisas, lembre destas. Todo o resto é consequência.

**1. Cada requisição atravessa cinco camadas, e cada camada tem um trabalho só.**
Rota diz *qual URL*; middleware diz *quem pode*; controlador *lê e responde*; serviço *decide*; repositório *fala SQL*. Se você souber dizer onde uma regra mora, você sabe explicar o sistema.

**2. O banco guarda fatos; o sistema calcula consequências.**
Não existe coluna "atrasado", nem coluna "quantidade disponível". Atraso é `data_prevista < CURRENT_DATE`. Disponibilidade é `quantidade_total − empréstimos que se sobrepõem ao período`. Guardar o que dá para calcular é convidar o dado a ficar errado.

**3. Disponibilidade é sobre intervalo, não sobre "agora".**
Um item pode estar livre hoje e ocupado na semana que vem. Por isso a pergunta certa é *"quantas unidades estão comprometidas entre a data de retirada e a data de devolução?"* — e a resposta usa a regra de sobreposição: `início A < fim B` **e** `fim A > início B`, com comparação estrita para que períodos que apenas se encostam não briguem.

**4. Empréstimo é uma máquina de estados, não um campo que se edita.**
`SOLICITADO → APROVADO → RETIRADO → DEVOLVIDO`, com desvios para `RECUSADO` e `CANCELADO`. Cada ação só vale a partir de um estado específico, e quem decide isso é uma tabela de transições em `emprestimos.transicoes.servico.js`.

**5. O servidor é a única autoridade.**
A tela esconde o botão, mas quem barra é o middleware. A tela valida o CPF, mas quem confere o dígito verificador é o serviço. A tela mostra o preço do erro, mas quem responde 401, 403, 409 ou 422 é o servidor.

---

## Mapa do sistema em uma tela

```
Visitante ──► vitrine pública (sem login)
                │
Aluno ──────────┤ catálogo → item → solicitar → meus empréstimos → cancelar
                │
Administrador ──┴ painel · fila · itens · categorias · QR
                        │
                        └── aprovar → retirar → devolver (e recusar)
```

![Arquitetura em camadas](../img/estudo/arquitetura.svg)

---

## Glossário rápido

| Termo | O que é |
|---|---|
| **RN** | Regra de negócio. `RN04` é a regra de disponibilidade |
| **RF** | Requisito funcional. `RF08` é solicitar empréstimo |
| **RNF** | Requisito não funcional. `RNF01` é desempenho |
| **ErroHttp** | Erro que carrega o código HTTP; o serviço lança, o middleware traduz |
| **Middleware** | Função que roda antes do controlador (ou depois, no caso do tratador de erros) |
| **Pool** | Conjunto de conexões reaproveitadas com o PostgreSQL |
| **View** | Consulta salva no banco, usada como se fosse tabela (`vw_emprestimos`) |
| **Seed** | Dados de exemplo aplicados por `db/seed.sql` |
| **Sessão** | Registro no banco ligado a um cookie; guarda quem está logado |
| **Serverless** | Modelo em que o código roda sob demanda, sem servidor fixo (Vercel) |

---

## O que a banca costuma cobrar

Três coisas, sempre:

1. **Você sabe o que o sistema faz?** (demonstração limpa, sem gaguejar)
2. **Você sabe por que ele foi feito assim?** (decisão + alternativa descartada)
3. **Você conhece os limites?** (o que não faz, o que quebraria em escala)

Os manuais 01 e 02 cobrem 1 e 2. O 04 cobre 3 — e é o que separa "fiz um trabalho" de "entendi o que fiz".

---

## Como o PDF é gerado

O PDF é uma consequência dos arquivos Markdown, não um documento editado à mão. Para regenerar depois de qualquer alteração:

```bash
python3 tools/gerar-pdf-estudo.py
```

O script usa `markdown` e `weasyprint`, monta capa e sumário e grava `EmprestaLab-material-de-estudo.pdf` nesta pasta. Se as bibliotecas não estiverem instaladas:

```bash
python3 -m pip install markdown weasyprint
```

Bons estudos.
