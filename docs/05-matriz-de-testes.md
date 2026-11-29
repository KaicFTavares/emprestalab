# 05 — Matriz de testes e evidências de verificação

**Projeto:** EmprestaLab  
**Data da última execução:** 21/11/2026  
**Ambiente:** Node.js v24.21.0, PostgreSQL 16.15, Linux x86_64

## 1. Estratégia

A suíte usa testes de integração com `node:test` e `supertest`. Cada arquivo de teste roda em um processo do executor e cria um banco PostgreSQL temporário cujo nome contém `test`. Antes de qualquer `TRUNCATE`, o helper consulta `current_database()` e aborta se o nome não cumprir a regra de segurança. Ao final, o banco é descartado.

Comando de execução:

```bash
npm test
```

**Resultado da última execução:** 24 testes, 24 aprovados, 0 falhas, 0 ignorados.

## 2. Testes automatizados

| ID | Regra/Requisito | Cenário verificável | Resultado |
|---|---|---|---|
| CT-01 | RN01, RF01 | Cadastrar o mesmo CPF duas vezes devolve 409 | Aprovado |
| CT-01b | RN01, RF01 | CPF com dígito verificador inválido é recusado com 400 | Aprovado |
| CT-01c | RN01, RF01 | CPF com e sem máscara geram o mesmo registro; o banco guarda só os dígitos | Aprovado |
| CT-02 | RN02, RF01/RF02 | Senha gravada como bcrypt; hash não contém a senha original | Aprovado |
| CT-03 | RN03, RNF04 | Perfil ALUNO recebe 403 em todas as 13 rotas exclusivas de ADMIN | Aprovado |
| CT-03b | RF03, RNF04 | Rota privada sem sessão recebe 401; ADMIN acessa o painel | Aprovado |
| CT-03c | RN03, RF05 | Escrita de item é aceita somente por ADMIN | Aprovado |
| CT-04 | RN04, RF07/RF08 | Períodos encostados não conflitam; período sobreposto é bloqueado | Aprovado |
| CT-05 | RN04, RF07 | Consulta informa a próxima data livre | Aprovado |
| CT-06 | RN04, RF09 | Aprovação revalida a disponibilidade diante de pedidos concorrentes | Aprovado |
| CT-07 | RN05, RF08 | Devolução prevista é sete dias após a data prevista de retirada | Aprovado |
| CT-08 | RN06, RF15 | Aluno em atraso recebe 409 com a pendência identificada | Aprovado |
| CT-09 | RN08, RF05 | Item desativado sai do catálogo, mas o registro é preservado | Aprovado |
| CT-10 | RN11, RF08 | Segundo pedido vivo do mesmo aluno e item é bloqueado | Aprovado |
| RN10 | RN10, RF08 | Data de retirada no passado é rejeitada com 422 | Aprovado |
| CT-11 | RN07, RF10 | Retirada e devolução registram datas, estado e notificações | Aprovado |
| CT-12 | RN12, RF09 | Recusa sem motivo suficiente é bloqueada; recusa válida muda o estado | Aprovado |
| CT-13 | RN13, RF10 | Devolução fora de `BOM` exige descrição e grava a ocorrência | Aprovado |
| CT-14 | RF11, RN03 | Aluno cancela o próprio pedido e não pode cancelar o de outro | Aprovado |
| CT-15 | RN09, RF05/RF08 | Item com zero unidade continua visível, mas não pode ser solicitado | Aprovado |
| VP-01 | RF19, LGPD | Vitrine pública não expõe nome de aluno nem CPF | Aprovado |
| VP-02 | RF19, minimização | Categorias públicas expõem somente `id`, `nome` e `total_itens` | Aprovado |
| PA-01 | RF14, RN03 | ADMIN recebe o painel composto; ALUNO recebe 403 | Aprovado |
| QR-01 | RF17, RN03 | ADMIN recebe PNG; ALUNO recebe 403 | Aprovado |

## 3. Verificações manuais no navegador

| ID | Fluxo | Resultado observado |
|---|---|---|
| NAV-01 | Abrir a vitrine sem sessão | Itens e categorias carregam; nenhum erro no console |
| NAV-02 | Entrar como administrador | Cabeçalho exibe Catálogo, Meus empréstimos, Administração e Painel |
| ADM-01 | Abrir a fila administrativa | 6 empréstimos renderizados; ações variam conforme o estado |
| ADM-02 | Abrir Itens e Categorias | 17 itens e 6 categorias renderizados; abas alternam corretamente |
| PAN-01 | Abrir o Painel | 6 indicadores, 5 itens mais usados, 2 localizações e 1 atraso renderizados |
| SEG-01 | Entrar como aluno e abrir Administração | Mensagem de acesso exclusivo; nenhum dado administrativo carregado |
| SEG-02 | Abrir detalhe do item como aluno | Área do QR code permanece oculta |
| QR-02 | Abrir detalhe do item como administrador | PNG 300×300 carregado; URL do QR aponta para o item |
| ERRO-01 | Console do navegador em vitrine, login, catálogo, item, meus empréstimos, admin e painel | Nenhum erro JavaScript observado |

As verificações manuais complementam os testes automatizados; elas não substituem a suíte.

## 4. Desempenho — RNF01

Comando:

```bash
npm run benchmark
```

Metodologia: banco temporário, 500 itens, 50 combinações de filtros, 20 aquecimentos e 200 requisições medidas. O relatório completo e reproduzível está em [`benchmark-rnf01.md`](benchmark-rnf01.md).

| Métrica | Resultado | Meta |
|---|---:|---:|
| p50 | 2,36 ms | — |
| p95 | 3,39 ms | < 500 ms |
| p99 | 4,05 ms | — |
| Erros | 0 | 0 |

Os valores devem ser atualizados pela última execução do script. A medição é local e não representa desempenho em produção.

## 5. Acessibilidade e qualidade estática

| Verificação | Comando | Resultado |
|---|---|---|
| Contraste WCAG 2.1 AA | `npm run test:contrast` | 17/17 pares aprovados, mínimo ≥ 4,5:1 |
| Sintaxe JavaScript | `node --check` em `src/`, `public/js/`, `scripts/`, `tests/` e `tools/` | Aprovado |
| Limite de tamanho | `find src public/js public/css scripts tests tools -type f ! -name 'abnt.py' -print0 \| xargs -0 wc -l` | Nenhum arquivo da aplicação, suíte ou ferramenta de verificação de desempenho e acessibilidade acima de 250 linhas |
| Isolamento do banco de teste | `npm test` e comparação de contagens no banco de demonstração | Banco de demonstração permaneceu inalterado |

## 6. Critério de encerramento

A entrega está pronta para demonstração quando:

1. `npm test` termina com todas as suítes aprovadas;
2. `npm run benchmark` termina com `passou: true` e zero erros;
3. `npm run test:contrast` aprova todos os pares;
4. `npm run db:reset` restaura o baseline local da demonstração;
5. o fluxo completo é executável no navegador sem erro no console;
6. as contas e a seed usadas na apresentação são conhecidas e estão documentadas no `README.md`.
