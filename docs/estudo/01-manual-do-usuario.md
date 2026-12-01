# Manual do usuário — EmprestaLab

> **Para que serve este manual:** descrever o sistema como quem usa, tela por tela. É o material que você vai seguir na demonstração e a base para responder "o que esse botão faz?" sem hesitar.
>
> **Tempo de leitura:** 40 minutos. **Pré-requisito:** nenhum.

---

## Antes de começar

### O que o sistema faz

O EmprestaLab controla o empréstimo de componentes e equipamentos dos laboratórios do ICET/UFAM. Ele responde quatro perguntas:

1. **O que existe?** → catálogo de itens
2. **Está livre quando eu preciso?** → disponibilidade por período
3. **Quem está com o quê?** → registro de empréstimos
4. **O que está atrasado?** → painel de indicadores

### Os três perfis

| Perfil | Quem é | O que pode fazer |
|---|---|---|
| **Visitante** | qualquer pessoa, sem conta | ver a vitrine e o catálogo público |
| **Aluno** | estudante com CPF cadastrado pela coordenação | solicitar, acompanhar, cancelar e receber avisos |
| **Administrador** | coordenação / técnico do laboratório | tudo do aluno + aprovar, recusar, registrar retirada e devolução, cadastrar itens e ver o painel |

O perfil **não é escolhido no login**. As contas de aluno são provisionadas pela coordenação; o perfil administrativo só existe nos usuários criados pelo `seed.sql`. Isso é proposital: se a tela pudesse pedir "sou admin", qualquer pessoa seria.

### Contas de demonstração

| Perfil | CPF | Senha |
|---|---|---|
| Administrador | `529.483.716-19` | `Admin@2026` |
| Aluno (Ana) | `184.726.395-09` | `Aluno@2026` |
| Aluno (Carlos) | `736.159.482-46` | `Aluno@2026` |
| Aluno (Beatriz) | `905.274.613-34` | `Aluno@2026` |

> Os CPFs são fictícios, gerados apenas para a demonstração. Estão escritos na própria tela de login para facilitar a apresentação.

### Onde acessar

- **Local:** `http://localhost:3000` (depois de `npm start`)
- **Publicado:** `https://emprestalab-dun.vercel.app`

---

# Nível 1 — O visitante

O visitante é quem ainda não tem conta. Ele vê o sistema, mas não mexe em nada.

## 1.1 Vitrine pública

![Vitrine pública](../img/estudo/vitrine.png)

A página inicial (`/`) é a vitrine. Ela tem três partes:

**a) Chamada principal.** Explica em duas frases o problema que o sistema resolve. É o texto que você lê para a banca antes de mostrar qualquer tela.

**b) Três números.** Itens cadastrados, categorias e unidades disponíveis agora. Eles são calculados na hora, não digitados — se você cadastrar um item, o número muda ao recarregar.

**c) Catálogo público.** A lista de itens, com busca, categoria e localização.

> **Detalhe que vale ponto:** a vitrine usa um repositório separado (`itens-publico.repositorio.js`) que devolve **só** campos de catálogo. Nome de aluno, CPF e histórico nunca aparecem ali. É minimização de dados (LGPD), e existe um teste automatizado que verifica isso.

## 1.2 O que o visitante NÃO vê

- botão de solicitar empréstimo
- nomes de quem está com os itens
- painel, administração, notificações

Se ele tentar abrir `/painel.html` direto pela URL, o servidor responde **401** e a página redireciona para o login. Esconder o botão não é a proteção; a proteção é o servidor recusar.

---

# Nível 2 — O aluno

## 2.1 Antes de entrar

A interface não oferece autocadastro. A coordenação do ICET provisiona a conta do aluno com o CPF; se o CPF ainda não estiver cadastrado, procure a secretaria do instituto. Isso evita que qualquer pessoa crie uma conta em nome de outra.

### Por que CPF e não e-mail

O RU Digital da UFAM usa CPF. A coordenação do ICET também identifica o aluno pelo CPF. Usar e-mail obrigaria o aluno a inventar um dado que ele não usa no dia a dia do campus.

### O que acontece se o CPF for inválido

O sistema confere o **dígito verificador** (algoritmo módulo 11). `111.111.111-11` é recusado mesmo "passando na conta", porque é sequência repetida. Na tela de login, se faltar algum dígito aparece:

> **Informe os 11 dígitos do CPF.**

Se os 11 dígitos estiverem presentes mas a conta não fechar, aparece:

> **CPF inválido: confira os números digitados.**

### O que acontece se o CPF não estiver cadastrado

O login responde com a mesma mensagem usada para senha errada, para não revelar quais CPFs existem no sistema:

> **CPF ou senha incorretos. Confira os dados e tente novamente.**

Nesse caso, procure a coordenação para verificar o cadastro. O sistema guarda o CPF só com os 11 dígitos; por isso `529.483.716-19` e `52948371619` são o **mesmo** cadastro.

## 2.2 Entrar

![Tela de login](../img/estudo/login.jpg)

1. Informe o **CPF** (com ou sem máscara, tanto faz).
2. Informe a **senha**.
3. Clique em **Entrar**.

Erros possíveis:

| Mensagem | Significado |
|---|---|
| **CPF ou senha incorretos.** | CPF não existe **ou** senha errada. A mensagem é a mesma de propósito: não se revela quais CPFs existem |
| **Sua sessão expirou. Entre novamente.** | o cookie passou de 8 horas ou foi apagado |
| **A senha precisa ter pelo menos 8 caracteres.** | campo vazio ou curto (validação da própria tela) |
| **Informe CPF e senha para entrar.** | faltou preencher, quando a requisição chega direto à API |

## 2.3 Catálogo do aluno

![Catálogo de itens](../img/estudo/catalogo.png)

É a mesma lista da vitrine, com uma diferença: agora você pode solicitar.

**Os quatro filtros** funcionam juntos e sem recarregar a página:

| Filtro | Comportamento |
|---|---|
| **Buscar** | procura no nome e na descrição, sem diferenciar maiúsculas |
| **Categoria** | uma categoria por vez |
| **Localização** | laboratório, sala ou responsável |
| **Disponibilidade** | `Todos`, `Disponíveis`, `Emprestados` |

**Como ler o cartão de um item:**

```
MICROCONTROLADORES E PLACAS     ← categoria
Arduino Uno R3                  ← nome
Placa de desenvolvimento ATmega328P
📍 LAB. DE ROBÓTICA              ← onde está
[ 5 DE 5 DISPONÍVEIS ]          ← quantas unidades estão livres AGORA
[ Ver detalhes ]
```

O selo verde é a disponibilidade **de agora**, não do período que você vai pedir. Um item pode estar `5 DE 5` e ainda assim não ter unidade livre na data que você quer — por isso existe a linha do tempo no detalhe.

**Se a busca não achar nada**, a tela diz "Nenhum item encontrado" e sugere limpar os filtros.

## 2.4 Detalhe do item

![Detalhe do item](../img/estudo/item-detalhe.png)

A página tem dois lados.

**Esquerda — ficha do item.** Quatro cartões: localização, unidades cadastradas, disponíveis agora e estado de conservação.

**Esquerda, embaixo — linha do tempo de disponibilidade.** Este é o pedaço mais importante da tela. Ela mostra os períodos já reservados por outras pessoas e deixa claro que, **fora** desses períodos, as unidades estão livres.

No exemplo da imagem: existe 1 unidade reservada de 30/11 a 07/12. Como o item tem 5 unidades, ainda sobram 4 para esse mesmo período.

**Direita — formulário de solicitação.**

1. Escolha a **data de retirada**.
2. O sistema mostra na hora quantas unidades estão livres naquele período: *"4 unidade(s) disponível(is) de 30/11/2026 até 07/12/2026"*.
3. Clique em **Enviar solicitação**.

O prazo é sempre **7 dias corridos** a partir da data de retirada. Isso não é escolha do usuário: é a regra RN05, aplicada pelo servidor.

### Quando o botão não aparece

O sistema explica o motivo em vez de só esconder:

| Situação | Mensagem |
|---|---|
| item desativado | *Este item foi desativado e não pode ser emprestado.* |
| sem unidades em uso | *Este item está sem unidades em condições de uso.* |
| tudo emprestado agora | *Todas as unidades estão emprestadas neste momento.* |

## 2.5 Solicitar empréstimo

Ao clicar em **Enviar solicitação**, o servidor faz cinco verificações **nesta ordem**:

1. a data está no formato certo? (senão 422)
2. a data é hoje ou depois? (senão 422)
3. o item existe e está ativo? (senão 404 ou 409)
4. você tem empréstimo atrasado? (senão 409 — RN06)
5. você já tem pedido vivo deste mesmo item? (senão 409 — RN11)
6. há unidade livre no período? (senão 409 — RN04)

Se tudo passar, o pedido nasce com status **SOLICITADO** e os administradores recebem uma notificação.

> **Ordem importa.** O sistema valida primeiro o que o usuário consegue corrigir sozinho (data) e só depois o que depende do laboratório (disponibilidade). Assim a mensagem de erro é sempre a mais útil possível.

### Mensagens de recusa e o que fazer

| Mensagem | Causa | Solução |
|---|---|---|
| *A data de retirada não pode ser no passado* | você escolheu ontem | escolha hoje ou depois |
| *Você tem 1 empréstimo(s) em atraso* | RN06 | devolva o item atrasado primeiro |
| *Você já tem uma solicitação ativa deste item* | RN11 | cancele a existente ou aguarde resposta |
| *Não há unidade disponível de X a Y. A próxima data livre é Z* | RN04 | use a data sugerida |

## 2.6 Meus empréstimos

![Meus empréstimos](../img/estudo/meus-emprestimos.png)

A página separa **Em andamento** e **Histórico**.

Cada cartão mostra:

- nome do item e localização
- **Solicitado em** — o dia do pedido
- **Retirada** — a data combinada
- **Devolução prevista** — retirada + 7 dias
- **Retirado em** — só aparece depois da retirada
- **Prazo** — "em 2 dias", "hoje", "atrasado há 5 dias"
- selo de status

**Ordem dos cartões:** primeiro os `RETIRADO` (o que está na sua mão), depois `SOLICITADO`, depois `APROVADO`, depois o resto. É a ordem de urgência, não a ordem de criação.

### Os seis status, em linguagem de usuário

| Status | O que significa para você |
|---|---|
| **SOLICITADO** | pedido enviado, aguardando o administrador |
| **APROVADO** | liberado; você pode retirar no laboratório |
| **RETIRADO** | o item está com você; conta prazo |
| **DEVOLVIDO** | devolvido e registrado; foi para o histórico |
| **RECUSADO** | o administrador recusou e explicou o motivo |
| **CANCELADO** | você (ou o admin) cancelou antes da retirada |

## 2.7 Cancelar um pedido

O botão **Cancelar pedido** aparece enquanto o status é `SOLICITADO` ou `APROVADO`. Depois da retirada, não dá mais — o item já saiu do laboratório e o caminho é devolver.

Ao cancelar, os administradores são avisados. O registro **não é apagado**: ele muda para `CANCELADO` e continua no histórico. Isso é o que permite responder "quantas vezes essa pessoa desistiu?" no futuro.

## 2.8 Notificações

O sino no cabeçalho mostra um número vermelho com os avisos não lidos (a partir de 10 aparece `9+`).

Ao clicar, abre um painel com:

- a lista de avisos, do mais novo para o mais antigo
- os não lidos destacados
- o botão **Marcar todas como lidas**

**Quando você recebe aviso:**

| Evento | Quem recebe |
|---|---|
| você solicitou | os administradores |
| aprovaram | você |
| recusaram | você (com o motivo) |
| registraram a retirada | você (com a data de devolução) |
| registraram a devolução | você |
| você cancelou | os administradores |
| seu prazo venceu | você — o aviso de atraso é criado automaticamente |

> **Detalhe:** o aviso de atraso não depende de um robô rodando de madrugada. Ele é criado quando alguém abre a lista de notificações, e só se ainda não existir um aviso de atraso para aquele empréstimo. Isso se chama **idempotência**: rodar dez vezes dá o mesmo resultado de rodar uma.

---

# Nível 3 — O administrador

Para entrar como administrador, use `529.483.716-19` / `Admin@2026`. O cabeçalho ganha dois itens: **Administração** e **Painel**.

## 3.1 Fila de solicitações

![Fila de solicitações](../img/estudo/admin-fila.png)

A tela de Administração tem três abas: **Fila de solicitações**, **Itens** e **Categorias**.

A fila lista **todos** os empréstimos, do mais recente para o mais antigo, com filtro por status.

**Colunas:** Aluno · Item · Retirada · Devolução · Status · Ações.

**Os botões mudam conforme o status** — é a máquina de estados aparecendo na interface:

| Status | Botões disponíveis |
|---|---|
| SOLICITADO | **Aprovar** · **Recusar** |
| APROVADO | **Registrar retirada** |
| RETIRADO | **Registrar devolução** |
| DEVOLVIDO / RECUSADO / CANCELADO | nenhum |

Se você tentar uma ação fora de hora (por exemplo, aprovar algo já retirado), o servidor responde **409** explicando qual status era esperado.

## 3.2 Aprovar

Ao clicar em **Aprovar**, o sistema **reconfere a disponibilidade** naquele instante. Isso existe porque entre o pedido do aluno e a sua decisão outra pessoa pode ter reservado a última unidade.

- se ainda houver unidade → status vira `APROVADO` e o aluno é avisado
- se não houver → **409**: *"Não há mais unidades livres deste item no período pedido."*

> **Por que revalidar?** Porque a disponibilidade é uma foto do momento. Aprovar sem reconferir seria confiar em um dado velho.

## 3.3 Recusar

O botão **Recusar** abre uma caixa pedindo o **motivo** (mínimo 5 caracteres). O motivo é obrigatório e vai direto para a notificação do aluno.

Recusar sem explicar é o tipo de coisa que gera aluno na porta do laboratório perguntando "por quê?" — o sistema evita isso por construção.

## 3.4 Registrar retirada

Só vale para status `APROVADO`. O sistema grava **a data de hoje** como data de retirada e avisa o aluno com o prazo de devolução.

A partir daqui o item conta como "fora do laboratório" e a disponibilidade cai.

## 3.5 Registrar devolução

Só vale para status `RETIRADO`. A caixa pede:

- **Estado de conservação:** `NOVO`, `BOM`, `REGULAR` ou `RUIM`
- **Observação:** obrigatória se o estado **não** for `BOM`

Exemplo: voltou `RUIM` → precisa descrever o que aconteceu ("cabo rompido na ponta"). Isso cria o registro que justifica cobrar o conserto depois.

Ao confirmar, o status vira `DEVOLVIDO`, a data de devolução é gravada e o item volta a contar como disponível.

> **Atraso não impede a devolução.** Um item atrasado pode (e deve) ser devolvido normalmente. O atraso fica no histórico como fato, não como bloqueio.

## 3.6 Aba Itens

Aqui você cadastra o que o laboratório tem.

**Campos:**

| Campo | Regra |
|---|---|
| Nome | mínimo 2 caracteres |
| Descrição | opcional |
| Categoria | obrigatória, precisa existir |
| Localização | mínimo 2 caracteres (laboratório, sala ou responsável) |
| Quantidade total | inteiro ≥ 0 |
| Estado | NOVO, BOM, REGULAR ou RUIM |

**Ações por item:** editar e **desativar**.

### Desativar ≠ excluir

O botão **Desativar** faz exclusão lógica: o item some do catálogo, mas o registro e todo o histórico de empréstimos continuam no banco.

Por que não apagar? Porque um empréstimo antigo aponta para aquele item. Apagar quebraria o histórico — e o histórico é justamente o que dá valor ao sistema.

> Existe um teste automatizado que desativa um item e verifica que o empréstimo antigo continua consultável.

### Etiqueta com QR code

Ao abrir o detalhe de um item como administrador, aparece uma **etiqueta com QR code**. Ela aponta para a página daquele item, para colar no equipamento físico: quem escanear cai direto na ficha certa.

## 3.7 Aba Categorias

Criar, renomear e excluir categorias.

**A exclusão é bloqueada se houver itens na categoria:**

> *Esta categoria possui 3 item(ns) vinculado(s). Mova ou desative esses itens antes de excluir a categoria.*

Isso não é implicância: sem essa trava, os itens ficariam órfãos e o catálogo quebraria.

## 3.8 Painel de indicadores

![Painel do laboratório](../img/estudo/painel.png)

Seis números no topo:

| Indicador | Como é calculado |
|---|---|
| Empréstimos ativos | status `RETIRADO` |
| Empréstimos em atraso | `RETIRADO` e `data_prevista < hoje` |
| Solicitações aguardando resposta | status `SOLICITADO` |
| Itens cadastrados | itens ativos |
| Devoluções neste mês | `DEVOLVIDO` com devolução no mês corrente |
| Alunos cadastrados | usuários com perfil `ALUNO` |

Abaixo, três blocos:

- **Itens mais utilizados** — ranking por número de empréstimos
- **Empréstimos por localização** — distribuição por laboratório/sala
- **Empréstimos em atraso** — tabela com aluno, CPF, item, localização, devolução prevista e dias de atraso

O botão **Atualizar** recarrega tudo. Não há atualização automática: os números são uma foto do momento em que a página abriu.

---

# Nível 4 — Entender as regras

Esta parte é a ponte entre "eu sei usar" e "eu sei explicar". Cada regra tem um código (RN) usado nos documentos e nos testes.

![O caminho de uma solicitação](../img/estudo/fluxo-solicitacao.svg)

O desenho acima é o fluxo completo, do aluno escolhendo o item até a devolução registrada. Note que **aprovar não é entregar**: a retirada é um passo separado, e é ela que faz o prazo começar a contar.

| Código | Regra | O que o usuário percebe |
|---|---|---|
| **RN01** | CPF único | "Este CPF já está cadastrado" |
| **RN02** | senha só como hash | ninguém, nem o admin, consegue ler a senha |
| **RN03** | só admin escreve | aluno não vê os botões e recebe 403 se tentar pela API |
| **RN04** | disponibilidade por período | "Não há unidade disponível de X a Y" |
| **RN05** | prazo de 7 dias | a data de devolução vem preenchida sozinha |
| **RN06** | atraso bloqueia novo pedido | "Você tem 1 empréstimo em atraso" |
| **RN07** | retirada e devolução registram datas | o histórico mostra quando saiu e voltou |
| **RN08** | exclusão lógica de item | o item some do catálogo, o histórico fica |
| **RN09** | item com 0 unidades continua visível | aparece, mas não pode ser pedido |
| **RN10** | data de retirada não pode ser passada | erro ao escolher ontem |
| **RN11** | um pedido vivo por aluno/item | "Você já tem uma solicitação ativa" |
| **RN12** | recusa exige motivo | caixa de texto obrigatória |
| **RN13** | devolução fora de BOM exige descrição | observação obrigatória |

> **Dica de defesa:** decore três — RN04, RN06 e RN08. São as que a banca mais explora porque envolvem decisão de projeto, não só validação de campo.

---

# Mensagens de erro: guia de bolso

| Código | Quando aparece | Exemplo |
|---|---|---|
| **400** | dado malformado | CPF inválido, senha curta, motivo com menos de 5 letras |
| **401** | não está logado | sessão expirada |
| **403** | logado, mas sem permissão | aluno tentando aprovar |
| **404** | não existe | item apagado, rota errada |
| **409** | conflito com o estado atual | sem unidade livre, CPF duplicado, ação fora de hora |
| **422** | dado válido no formato, inválido na regra | data no passado |
| **500** | erro inesperado | banco fora do ar |

**Por que 409 e 422 são diferentes?** `422` é "o valor está errado" (data no passado). `409` é "o valor está certo, mas o mundo não permite agora" (sem unidade livre). Essa distinção aparece nas mensagens e nos testes.

---

# Perguntas frequentes

**O sistema envia e-mail?**
Não. As notificações são internas, no sino. Envio de e-mail ficou fora do escopo declarado.

**Posso mudar minha senha?**
Nesta versão, não. Seria a primeira melhoria de uma versão 2.

**O administrador consegue ver minha senha?**
Não. O banco guarda só o hash bcrypt. Nem o administrador, nem quem tiver acesso ao banco consegue ler a senha.

**Por que meu empréstimo foi recusado?**
A notificação traz o motivo escrito pelo administrador. Se não trouxer, é falha de uso — o sistema exige o motivo.

**Posso ficar com o item mais de 7 dias?**
O prazo é fixo nesta versão. Passar do prazo não bloqueia a devolução, mas gera atraso no histórico e bloqueia novos pedidos até a devolução.

**Por que o item aparece "5 de 5 disponíveis" mas não consigo pedir?**
Porque a disponibilidade do cartão é **agora**, e a do pedido é **no período escolhido**. Olhe a linha do tempo: pode haver reserva justamente na sua data.

**O que acontece se duas pessoas pedirem a última unidade?**
A primeira que enviar reserva. A segunda recebe 409 com a próxima data livre. Se as duas forem aprovadas por engano, a segunda aprovação falha porque a disponibilidade é reconferida no momento da aprovação.

---

# Roteiro de demonstração (5 minutos)

Ensaie nesta ordem. Cada passo tem uma frase pronta.

**0:00 — Vitrine (30s)**
> "Este é o catálogo público. Qualquer pessoa consulta o que o laboratório tem antes de criar conta."

**0:30 — Login como aluno (30s)**
> "O acesso é por CPF, igual ao RU Digital da UFAM."

**1:00 — Catálogo e filtros (45s)**
> "Quatro filtros combinam sem recarregar a página. O selo verde é a disponibilidade de agora."

**1:45 — Detalhe e linha do tempo (1min)**
> "Aqui está o diferencial: a linha do tempo mostra os períodos já reservados. O prazo é sempre sete dias, definido pelo servidor."

**2:45 — Solicitar (30s)**
> "Ao enviar, o pedido nasce como SOLICITADO e os administradores são notificados."

**3:15 — Meus empréstimos (30s)**
> "O aluno acompanha prazo, status e pode cancelar antes da retirada."

**3:45 — Administração (1min)**
> "Na fila, cada status oferece só as ações válidas: aprovar, retirar, devolver. Aprovar revalida a disponibilidade na hora."

**4:45 — Painel (15s)**
> "E o painel fecha: ativos, atrasados, pendentes e ranking de uso."

**Plano B:** se a internet cair, tudo funciona local com `npm start`. Se o banco da nuvem cair, use o local. Tenha as duas janelas abertas antes de começar.

---

**Próximo passo:** [Manual técnico](02-manual-tecnico.md) — agora por dentro.
