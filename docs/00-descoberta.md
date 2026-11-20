# 00 — Descoberta: problema, evidências e decisões

> Documento interno (não vai para o professor como está). Serve para alimentar a
> introdução/justificativa do relatório e as decisões de escopo.

## 1. Como o problema apareceu (evidência primária)

Relato do próprio autor do projeto, durante a disciplina de **Sistemas Embarcados**:

1. Ele e uma colega precisavam montar um projeto prático de embarcados.
2. Compraram as peças necessárias com recursos próprios.
3. Na hora da montagem, **faltou um componente**.
4. Começaram a procurar quem tivesse a peça no ICET — sem saber quem tem, onde está,
   nem se está disponível.
5. Depois de procurar, encontraram **um professor que emprestou** o componente.

**Leitura do problema:** o ICET possui peças, componentes e equipamentos distribuídos
entre laboratórios, professores e alunos, mas **não existe um lugar único que diga o que
existe, onde está e se está disponível**. A solução atual é social e aleatória: comprar
de novo, perguntar em grupos, bater de porta em porta.

## 2. Quem sente o problema

| Persona | Dor concreta |
|---|---|
| Aluno de projeto prático | Perde tempo procurando peça; compra de novo por não saber que existe; atrasa a entrega da disciplina |
| Professor que empresta | Empresta no informal, sem registro de prazo e devolução; esquece com quem está |
| Técnico / responsável por laboratório | Não sabe o que saiu do lab, o que voltou ou o que está quebrado |
| Coordenação | Não tem indicador de demanda, uso ou perdas |

## 3. Como resolvem hoje (alternativas)

- Comprar o componente novamente (custo e prazo de entrega).
- Pedir em grupos de WhatsApp/Telegram do curso.
- Perguntar a professores e colegas oralmente.
- Anotar em caderno ou não registrar nada.

## 4. Contexto físico

- O ICET reúne laboratórios de áreas diversas (química, agro, matemática, física,
  pedagogia, enfermagem); os laboratórios ligados à tecnologia são voltados a software.
- Espaços citados por colegas como pontos de apoio a projetos: **NETGI** (software),
  **Lab Navir** (robótica), **Lab 313** (impressão 3D) e o **NUPEC/LAMAPP** (pesquisa,
  Bloco C, sala 205 — chamada pública 001/2026, com vagas para voluntários em Pesquisa
  Operacional, Políticas Públicas/Ciência de Dados e Segurança Pública/Desenvolvimento
  de Sistemas).
- Componentes eletrônicos circulam informalmente entre alunos e professores.

> ⚠️ **Não afirmar vínculo institucional.** O autor não participa ativamente desses
> laboratórios e não há autorização formal de uso dos nomes. Por isso a proposta trata a
> localização como **campo cadastrável** ("Laboratório de Robótica", "Sala 313",
> "Responsável: Prof. X"), e não como parceria. Nomes reais só entram no `seed.sql` como
> dado de exemplo.
>
> **Canal de validação possível:** colegas do NETGI e do NUPEC/LAMAPP (inscrição feita na
> chamada 001/2026) podem responder a um formulário curto sobre o problema — evidência
> secundária para o relatório, sem depender de autorização de uso do espaço.

## 5. Concorrentes e alternativas

| Alternativa | Faz bem | Lacuna |
|---|---|---|
| WhatsApp / grupos | Rápido para perguntar | Sem busca, sem histórico, mensagem se perde |
| Caderno do laboratório | Registro simples | Não é consultável, não avisa atraso, não tem indicador |
| Planilha compartilhada | Estruturada | Sem controle de acesso, fácil de quebrar, sem fluxo de aprovação |
| Comprar a peça | Resolve na hora | Custo e prazo; não resolve o desperdício coletivo |

**Conclusão:** não é um mercado comercial — é um problema de **gestão de inventário
compartilhado**. A solução certa é construir, não comprar: um sistema pequeno e específico.

## 6. Restrições do projeto

| Restrição | Valor |
|---|---|
| Equipe | 1 integrante — trabalho individual **já autorizado pelo professor** |
| Prazo | Até 01/12/2026, com possibilidade de apresentação antecipada |
| Orçamento | Zero (execução local) |
| Conhecimento prévio | Node/Express básico; PostgreSQL iniciante |
| Apresentação | 15 min no Lab 309, com arguição individual |

## 7. Decisões tomadas

| # | Decisão | Justificativa |
|---|---|---|
| D1 | Domínio: empréstimo de componentes e equipamentos de laboratório | Problema vivido, delimitado e verificável |
| D2 | 2 perfis: Aluno e Administrador | Reduz superfície de UI sem perder controle de acesso |
| D3 | Front-end em HTML/CSS/JS puro com Fetch | Rubrica exige DOM/Fetch; permite defender cada linha |
| D4 | Autenticação por sessão + bcrypt | Menos código que JWT, mais simples de explicar |
| D5 | 4 tabelas no MVP | Menos junções, modelagem ainda realista |
| D6 | Atraso calculado por consulta, não armazenado | Evita inconsistência de dado derivado |

## 8. Escopo priorizado (MoSCoW)

| Prioridade | Item |
|---|---|
| **Must** | Cadastro/login/logout; perfis; CRUD de categorias; CRUD de itens com localização; busca e filtro; solicitação; aprovação/recusa; retirada; devolução; bloqueio por atraso; histórico |
| **Should** | Painel com contadores (ativos, atrasados, mais usados); filtro por laboratório; paginação |
| **Could** | Prorrogação de prazo; log de auditoria; exportar CSV |
| **Won't** | Pagamento, e-mail, upload, app mobile, integração com patrimônio, reserva de salas |

## 9. Perguntas em aberto

1. ~~O professor aceita trabalho individual?~~ **Resolvido: autorizado.**
2. Quais locais usar como dado de exemplo no `seed.sql`, sem alegar parceria institucional?
3. Podemos mencionar o episódio do empréstimo do professor na apresentação?
4. Há exigência de testes automatizados ou basta a demonstração funcional?
