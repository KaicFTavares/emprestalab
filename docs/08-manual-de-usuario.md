# Manual de usuário do EmprestaLab

**Sistema:** EmprestaLab — Gestão de empréstimos do ICET/UFAM  
**Versão documentada:** 1.0.0  
**Público:** visitantes, alunos, técnicos, professores responsáveis e coordenadores do laboratório.

---

## 1. Visão geral

O **EmprestaLab** é um sistema web para consultar, solicitar e acompanhar o empréstimo de componentes e equipamentos de laboratório.

O sistema foi criado para responder a três perguntas:

1. **O item existe?**
2. **Onde está?**
3. **Está disponível no período de que preciso?**

Ele oferece:

- catálogo público, sem necessidade de login;
- cadastro e login de alunos;
- catálogo autenticado com busca, filtros e paginação;
- consulta de disponibilidade por período;
- linha do tempo dos períodos reservados;
- fluxo completo de solicitação, aprovação, recusa, retirada, devolução e cancelamento;
- bloqueio de novas solicitações quando o aluno está em atraso;
- notificações internas no sino do cabeçalho;
- administração de itens e categorias;
- painel administrativo com indicadores e lista de atrasos;
- etiqueta com QR code para os administradores.

> **Objetivo do manual:** explicar como utilizar o sistema e como ele funciona por trás das telas. As regras aqui descritas correspondem ao comportamento implementado e validado na versão 1.0.0.

---

## 2. Antes de começar

### 2.1 Requisitos para executar o sistema

Para instalar e executar o EmprestaLab, são necessários:

- **Node.js 20 ou superior**;
- **npm 10 ou superior**;
- **PostgreSQL 16**, normalmente na porta `5432`.

No Ubuntu ou Debian, o PostgreSQL pode ser instalado e iniciado com:

```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql
```

Para a instalação local de demonstração, você pode configurar a senha do superusuário conforme o exemplo abaixo ou substituir as credenciais no `.env` pelas que já existem na sua máquina:

```bash
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';"
```

### 2.2 Primeira instalação

Abra um terminal na pasta do projeto e execute:

```bash
npm install
cp .env.example .env
```

Edite o arquivo `.env` e informe a conexão com o banco e um segredo para a sessão:

```ini
DATABASE_URL=postgres://postgres:postgres@localhost:5432/emprestalab
SEGREDO_SESSAO=valor-aleatorio-e-exclusivo-deste-sistema
PORT=3000
NODE_ENV=development
```

Para gerar um segredo aleatório:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Crie o banco, as tabelas e os dados de demonstração:

```bash
npm run db:init
```

Inicie o servidor:

```bash
npm start
```

Abra no navegador:

```text
http://localhost:3000
```

Para desenvolvimento com reinício automático ao salvar arquivos, use:

```bash
npm run dev
```

Para encerrar o servidor, pressione `Ctrl+C` no terminal.

### 2.3 Contas de demonstração

| Perfil | CPF | Senha |
|---|---|---|
| Administrador | `529.483.716-19` | `Admin@2026` |
| Aluno | `184.726.395-09` | `Aluno@2026` |
| Aluno | `736.159.482-46` | `Aluno@2026` |
| Aluno | `905.274.613-34` | `Aluno@2026` |

Essas contas são criadas pelo `db/seed.sql`. O `seed` também cria categorias, itens e exemplos de empréstimo em diferentes situações. Os CPFs são fictícios, gerados apenas para a demonstração.

### 2.4 Restaurar a demonstração

Antes de uma apresentação, o baseline pode ser restaurado com:

```bash
npm run db:reset
```

> **Atenção:** `db:reset` apaga os dados existentes no banco local de demonstração. O comando é recusado em produção e em bancos com nomes não autorizados.

### 2.5 Verificar se o sistema está funcionando

Execute a suíte de testes:

```bash
npm test
```

Na versão documentada, o resultado esperado é **24 testes aprovados e nenhuma falha**. A suíte utiliza um banco temporário isolado e não modifica o banco de demonstração.

---

## 3. Quem pode usar cada parte

| Área | Visitante | Aluno | Administrador |
|---|:---:|:---:|:---:|
| Vitrine pública | ✓ | ✓ | ✓ |
| Criar conta e entrar | ✓ | ✓ | ✓ |
| Catálogo autenticado | — | ✓ | ✓ |
| Consultar item e disponibilidade | — | ✓ | ✓ |
| Solicitar empréstimo | — | ✓ | ✓ |
| Acompanhar e cancelar pedidos | — | ✓ | ✓ |
| Fila de solicitações | — | — | ✓ |
| Cadastrar e desativar itens | — | — | ✓ |
| Cadastrar e excluir categorias | — | — | ✓ |
| Painel de indicadores | — | — | ✓ |
| Gerar QR code do item | — | — | ✓ |

A interface esconde as ações que o perfil não pode usar. A autorização também é verificada no servidor, portanto ocultar um botão não é a única proteção.

---

## 4. Conceitos importantes

### 4.1 Item, unidade e categoria

- **Item:** o bem que pode ser emprestado, por exemplo, “Multímetro digital”.
- **Unidade:** uma unidade física desse item. Um item pode ter, por exemplo, quatro unidades cadastradas.
- **Categoria:** agrupamento usado para organizar e filtrar o catálogo, por exemplo, “Sensores” ou “Ferramentas”.
- **Localização:** laboratório, sala ou responsável onde o item está armazenado. É um campo cadastrável, não uma lista fixa.

### 4.2 Datas de um empréstimo

| Data | Significado |
|---|---|
| **Solicitado em** | Dia em que o pedido foi enviado. |
| **Retirada** | Data escolhida pelo aluno para retirar o item. |
| **Retirado em** | Dia real em que o administrador registrou a retirada. |
| **Devolução prevista** | Data calculada automaticamente: retirada + 7 dias. |
| **Devolvido em** | Dia real em que o administrador registrou a devolução. |

A data de devolução é calculada a partir da **data de retirada informada na solicitação**. Registrar a retirada em outro dia não muda automaticamente essa data.

### 4.3 Prazo padrão

Todo empréstimo tem prazo padrão de **7 dias corridos**.

Exemplo:

- retirada: 10/03/2026;
- devolução prevista: 17/03/2026.

### 4.4 Disponibilidade

O sistema calcula a disponibilidade de duas formas:

- **Disponíveis agora:** quantidade total menos as unidades aprovadas ou retiradas quecomprometem o dia de hoje.
- **Disponibilidade no período:** quantidade total menos as unidades comprometidas em todo o intervalo solicitado.

Períodos que apenas se encostam não entram em conflito. Por exemplo, uma devolução prevista para o dia 10 e uma retirada no dia 10 podem usar a mesma unidade.

### 4.5 Atraso

Um empréstimo está atrasado quando:

- ele está com status **Retirado**; e
- a data de devolução prevista já passou.

O atraso é calculado pelo sistema em tempo real. Ele não precisa ser corrigido manualmente.

### 4.6 Ciclo de status

```text
SOLICITADO ──aprovar──> APROVADO ──registrar retirada──> RETIRADO ──registrar devolução──> DEVOLVIDO
      │                       │
      ├──recusar──> RECUSADO  └──cancelar──> CANCELADO
      └──cancelar──> CANCELADO
```

| Status | Rótulo na tela | O que significa | Próximas ações |
|---|---|---|---|
| `SOLICITADO` | **Solicitado** | O pedido foi enviado e aguarda decisão. | Administrador aprova ou recusa; aluno cancela. |
| `APROVADO` | **Aprovado** | O item está reservado para o período pedido. | Administrador registra a retirada; aluno cancela antes da retirada. |
| `RETIRADO` | **Retirado** | O item foi entregue e está em uso. | Administrador registra a devolução. |
| `DEVOLVIDO` | **Devolvido** | O item voltou ao laboratório. | Encerrado. |
| `RECUSADO` | **Recusado** | O pedido foi negado com um motivo. | Encerrado. |
| `CANCELADO` | **Cancelado** | O pedido foi cancelado antes da retirada. | Encerrado. |

### 4.7 Como o sistema processa um pedido

Para entender o funcionamento por trás das telas, um pedido percorre esta sequência:

1. O navegador consulta a disponibilidade do item para a data escolhida.
2. Ao clicar em **Enviar solicitação**, o navegador envia o pedido para a API.
3. O servidor valida os dados e as regras de negócio; o navegador não decide sozinho se o pedido é válido.
4. Se estiver válido, o registro é gravado no PostgreSQL com status **Solicitado** e os administradores recebem uma notificação.
5. Quando o administrador aprova, o servidor verifica novamente a disponibilidade e muda o status para **Aprovado**.
6. A retirada e a devolução são registradas pelo administrador, atualizando as datas e a situação do empréstimo.
7. O histórico individual e o painel administrativo são atualizados a partir dos registros do banco.

A interface mostra o resultado dessas regras; o servidor continua sendo a autoridade final sobre o que é permitido.

---

## 5. Para o visitante: consultar o catálogo público

### 5.1 Abrir a vitrine

Na página inicial, você acessa a **Vitrine pública**. Não é necessário ter conta.

A capa mostra:

- total de itens cadastrados;
- total de categorias;
- total de unidades disponíveis agora.

### 5.2 Filtrar o catálogo

Na área **Catálogo público**, é possível:

- **Buscar** por nome ou descrição;
- selecionar uma **Categoria**;
- informar uma **Localização**;
- navegar entre páginas com **Anterior** e **Próxima**.

O filtro de localização exige o texto exato cadastrado no item. Por exemplo, `Lab. de Robótica` não corresponde a `Laboratório de Robótica`.

Cada cartão mostra:

- categoria;
- nome;
- descrição;
- localização;
- quantidade disponível agora;
- botão **Solicitar**.

### 5.3 Solicitar a partir da vitrine

O botão **Solicitar** leva à tela de login/cadastro. Depois de entrar, o sistema abre a página do item selecionado.

> A vitrine não mostra nomes de alunos, CPFs, datas de empréstimo ou histórico. Esses dados só aparecem para usuários autenticados e autorizados.

---

## 6. Para o aluno: criar conta e entrar

### 6.1 Criar conta

1. Abra **Entrar ou criar conta**.
2. Selecione a aba **Criar conta**.
3. Preencha:
   - **Nome completo:** mínimo de 3 caracteres;
   - **CPF:** único no sistema;
   - **Senha:** mínimo de 8 caracteres, com pelo menos uma letra e um número.
4. Clique em **Criar conta**.

O cadastro já abre a sessão e leva ao catálogo. Todo novo cadastro recebe o perfil **Aluno**.

### 6.2 Entrar

1. Na aba **Entrar**, informe CPF e senha.
2. Clique em **Entrar**.

Após entrar, o cabeçalho mostra **Catálogo**, **Meus empréstimos**, o sino de notificações e o botão **Sair**. O perfil administrador também vê **Administração** e **Painel**.

### 6.3 Sair

Clique em **Sair** no canto superior direito. A sessão será encerrada e você voltará à vitrine pública.

### 6.4 Sessão expirada

A sessão expira após oito horas sem atividade. Se isso acontecer, entre novamente. O sistema tenta preservar a página de destino para você continuar de onde parou.

---

## 7. Para o aluno: consultar o catálogo autenticado

A página **Catálogo de itens** só aparece para usuários autenticados.

### 7.1 Filtros disponíveis

- **Buscar:** pesquisa no nome ou na descrição;
- **Categoria:** seleciona uma categoria;
- **Localização:** seleciona uma localização cadastrada;
- **Disponibilidade:** mostra todos, somente os disponíveis agora ou somente os indisponíveis agora;
- **Filtrar:** aplica os filtros;
- **Anterior / Próxima:** percorre as páginas do resultado.

Cada cartão informa quantas unidades estão disponíveis em relação ao total cadastrado.

> O filtro de localização seleciona um valor exato. Se um item foi cadastrado como `Lab. de Robótica`, ele não aparecerá se o filtro usado for `Laboratório de Robótica`.

---

## 8. Para o aluno: consultar um item e solicitar o empréstimo

### 8.1 Abrir os detalhes

Clique em **Ver detalhes** no cartão de um item. A página mostra:

- nome e descrição;
- categoria;
- localização;
- unidades cadastradas;
- disponíveis agora;
- estado de conservação;
- linha do tempo de disponibilidade;
- formulário de solicitação.

### 8.2 Entender a linha do tempo

A **Linha do tempo de disponibilidade** mostra os períodos em que o item já está comprometido por empréstimos aprovados ou já retirados.

- Se não houver períodos reservados, aparece a mensagem de que o item está livre para solicitação.
- Cada período informa a data inicial, a data final e quantas unidades estão reservadas.
- Fora dos períodos apresentados, as unidades ficam livres, conforme o cálculo do sistema.

Para uma decisão definitiva, use o campo de data: a consulta feita ali considera todo o intervalo de sete dias.

### 8.3 Escolher a data de retirada

1. No campo **Data da retirada**, escolha a data desejada.
2. O sistema calcula automaticamente o período de sete dias.
3. Aguarde a mensagem abaixo do campo:
   - **unidade(s) disponível(is):** o período pode ser solicitado;
   - **sem unidades livres:** escolha outra data; o sistema também pode informar a próxima data livre.

O campo não aceita uma data anterior a hoje. Por padrão, a página sugere o dia seguinte.

### 8.4 Enviar a solicitação

1. Clique em **Enviar solicitação**.
2. O sistema valida novamente:
   - se o item continua ativo e possui unidades;
   - se o aluno não está com outro empréstimo em atraso;
   - se já existe pedido ativo do mesmo aluno para o mesmo item;
   - se existe unidade livre no período completo;
   - se a data não está no passado.
3. Se estiver tudo correto, aparecerá a mensagem **Solicitação enviada!**.
4. Você será levado a **Meus empréstimos**, onde o novo pedido aparecerá como **Solicitado**.

### 8.5 Motivos comuns para o pedido não ser enviado

| Mensagem | O que fazer |
|---|---|
| O item está sem unidades em condições de uso. | Escolher outro item ou solicitar ao responsável a reposição da unidade. |
| Todas as unidades estão emprestadas neste momento. | Aguardar a devolução. A linha do tempo ajuda a planejar, mas o pedido permanece bloqueado nesta versão. |
| Você tem empréstimo(s) em atraso. | Devolver o item atrasado. Novas solicitações permanecem bloqueadas enquanto o atraso existir. |
| Você já tem uma solicitação ativa deste item. | Aguardar a resposta ou cancelar o pedido existente em **Meus empréstimos**. |
| Não há unidade disponível no período. | Escolher a próxima data livre informada ou outro período. |
| A data de retirada não pode ser no passado. | Informar hoje ou uma data futura. |
| O item foi desativado. | Escolher outro item do catálogo. |

---

## 9. Para o aluno: acompanhar e cancelar pedidos

Abra **Meus empréstimos** pelo cabeçalho para acompanhar seus pedidos. Use o botão **Novo pedido** da página de acompanhamento para voltar ao catálogo e iniciar outra solicitação.

A página é dividida em duas áreas.

### 9.1 Em andamento

Contém os status:

- **Solicitado**;
- **Aprovado**;
- **Retirado**.

Cada cartão mostra:

- item e localização;
- situação atual;
- data da solicitação;
- data de retirada;
- devolução prevista;
- data real de retirada, quando existir;
- prazo em linguagem simples, como “hoje”, “amanhã” ou “há 3 dias”;
- número de dias de atraso, quando aplicável;
- observação do administrador, quando existir.

### 9.2 Cancelar um pedido

O botão **Cancelar pedido** aparece somente nos status **Solicitado** e **Aprovado**.

1. Clique em **Cancelar pedido**.
2. Confirme a solicitação na janela do navegador.
3. O pedido passa para **Cancelado** e vai para o histórico.

Depois que a retirada é registrada, o aluno não pode mais cancelar pelo sistema. A devolução deve ser regularizada com o administrador responsável.

### 9.3 Histórico

O histórico contém os pedidos encerrados:

- devolvidos;
- recusados;
- cancelados.

A recusa do administrador aparece como observação no cartão.

---

## 10. Para o aluno: usar as notificações

O sino **🔔** aparece no cabeçalho depois do login.

- Ao abrir o sino, o número sobre ele indica quantas notificações não lidas existem.
- Cada abertura do sino carrega novamente a lista e o contador.
- As 20 notificações mais recentes são mostradas.
- Clique no sino para abrir ou fechar a lista.
- Clique em **Marcar todas como lidas** para limpar o contador.

> **Limitação da versão atual:** a atualização automática do sino a cada 30 segundos foi prevista na documentação, mas não está inicializada pelas telas. Para conferir novidades, feche e abra o sino novamente ou recarregue a página.

### 10.1 Avisos que o aluno pode receber

- **Aprovação:** o pedido foi aprovado e informa a data de retirada;
- **Recusa:** o pedido foi recusado e mostra o motivo;
- **Retirada:** a retirada foi registrada e informa o prazo;
- **Atraso:** a devolução está vencida;
- **Devolução:** a devolução foi registrada.

O aviso de atraso é criado uma única vez para cada empréstimo atrasado.

> As notificações são **internas**. O sistema não envia e-mail, SMS ou notificações de aplicativo.

---

## 11. Para o administrador: acessar a área de gestão

Entre com uma conta de perfil **Administrador**. No cabeçalho, aparecerão as opções:

- **Administração**;
- **Painel**.

Usuários com perfil Aluno não podem executar as ações administrativas, mesmo que tentem abrir a URL diretamente.

---

## 12. Para o administrador: gerenciar a fila de solicitações

Abra **Administração**. A primeira aba é **Fila de solicitações**.

### 12.1 Consultar e filtrar a fila

A tabela apresenta:

- aluno;
- item;
- data de retirada;
- devolução prevista;
- status;
- ações disponíveis.

Use **Filtrar por status** para escolher:

- Todos;
- Solicitados;
- Aprovados (aguardando retirada);
- Retirados (em uso);
- Devolvidos;
- Recusados;
- Cancelados.

Clique em **Atualizar** para recarregar a fila. Os registros mais recentes aparecem primeiro.

### 12.2 Aprovar um pedido

1. Localize o pedido com status **Solicitado**.
2. Clique em **Aprovar**.
3. Confirme a mensagem de sucesso.

Ao aprovar, o sistema verifica novamente se ainda existe uma unidade livre no período. A aprovação não é um registro manual que ignora a disponibilidade.

Depois da aprovação:

- o aluno recebe uma notificação;
- o item fica reservado no período;
- aparece a ação **Registrar retirada**.

### 12.3 Recusar um pedido

1. Localize o pedido com status **Solicitado**.
2. Clique em **Recusar**.
3. Informe **Motivo da recusa**.
4. Clique em **Salvar**.

O motivo precisa ter pelo menos cinco caracteres. Ele será enviado ao aluno e aparecerá como observação no histórico do pedido.

### 12.4 Registrar a retirada

1. Localize um pedido com status **Aprovado**.
2. Clique em **Registrar retirada**.
3. O sistema registra a data real da retirada e muda o status para **Retirado**.

A devolução prevista continua sendo a data original informada na solicitação mais sete dias.

### 12.5 Registrar a devolução

1. Localize um pedido com status **Retirado**.
2. Clique em **Registrar devolução**.
3. Selecione o **Estado de conservação**:
   - `NOVO`: item novo;
   - `BOM`: em bom estado;
   - `REGULAR`: estado regular, com desgaste;
   - `RUIM`: em condição ruim.
4. Informe uma **Observação**, se necessário.
5. Clique em **Salvar**.

Quando o estado é diferente de `BOM`, a observação é obrigatória e precisa ter pelo menos cinco caracteres. O sistema registra a data real da devolução e muda o status para **Devolvido**.

---

## 13. Para o administrador: gerenciar itens

Na aba **Itens** da tela de Administração, use **Novo item** para cadastrar um novo bem.

### 13.1 Campos do item

| Campo | Orientação |
|---|---|
| **Nome do item** | Identificação do bem; mínimo de 2 caracteres. |
| **Descrição** | Modelo, especificações ou observações úteis. |
| **Categoria** | Selecione uma categoria existente. |
| **Localização** | Laboratório, sala ou responsável; mínimo de 2 caracteres. |
| **Quantidade de unidades** | Número inteiro maior ou igual a zero. |
| **Estado de conservação** | `NOVO`, `BOM`, `REGULAR` ou `RUIM`. |

Clique em **Salvar**. Uma mensagem confirma se o item foi cadastrado ou atualizado.

Se ainda não existir nenhuma categoria, acesse primeiro a aba **Categorias**, crie uma e depois volte para **Itens**.

### 13.2 Editar um item

1. Abra a aba **Itens**.
2. Clique em **Editar** na linha do item.
3. Altere os dados necessários.
4. Clique em **Salvar**.

### 13.3 Desativar um item

1. Clique em **Desativar** na linha do item.
2. Confirme a mensagem:
   > Desativar “nome do item”? Ele sai do catálogo, mas o histórico é preservado.

O item desativado:

- deixa de aparecer no catálogo;
- não aceita novas solicitações;
- mantém os empréstimos antigos no histórico;
- não é apagado fisicamente do banco.

Na versão atual, não há botão de reativação na interface. Também não há ação administrativa de exclusão definitiva de um item.

### 13.4 Item com quantidade zero

Um item com quantidade zero continua visível no catálogo, mas aparece como indisponível e não pode ser solicitado. Isso preserva o registro do item enquanto sinaliza que ele precisa de manutenção ou reposição.

---

## 14. Para o administrador: gerenciar categorias

Na aba **Categorias**, use **Nova categoria** para criar um agrupamento.

### 14.1 Criar e editar

- **Nome:** mínimo de 2 e máximo de 80 caracteres; deve ser único;
- **Descrição:** texto livre e opcional.

### 14.2 Excluir

1. Clique em **Excluir** na categoria.
2. Confirme a operação.

Uma categoria só pode ser excluída quando não possui itens vinculados. Isso inclui itens desativados, pois eles continuam preservando o histórico. Para excluir a categoria, mova todos os itens para outra categoria. Desativar um item não remove seu vínculo com a categoria.

A coluna **Itens** mostra quantos itens ativos estão atualmente na categoria.

---

## 15. Para o administrador: gerar a etiqueta com QR code

1. Abra um item pela página de detalhes.
2. Na lateral, localize **Etiqueta com QR code**.
3. Aponte a câmera do celular para a imagem ou clique em **Imprimir etiqueta**.

O QR code abre a página do item correspondente.

### 15.1 Cuidados ao imprimir

- A URL do QR code usa o endereço usado para abrir o sistema. Se ele foi aberto em `localhost`, o celular não conseguirá acessar esse endereço.
- Para uso real na rede do laboratório, abra o sistema por um endereço acessível aos dispositivos, como o nome da máquina ou o IP do servidor.
- O QR code é exclusivo do perfil Administrador.

---

## 16. Para o administrador: usar o painel do laboratório

Abra **Painel**. A página apresenta indicadores e gráficos do uso do acervo.

### 16.1 Indicadores

| Indicador | Como é calculado |
|---|---|
| **Empréstimos ativos (itens fora do laboratório)** | Empréstimos com status `RETIRADO`, inclusive os que já estão atrasados. |
| **Empréstimos em atraso** | Empréstimos `RETIRADO` cuja devolução prevista já passou. |
| **Solicitações aguardando resposta** | Empréstimos com status `SOLICITADO`. |
| **Itens cadastrados** | Itens ativos no catálogo. |
| **Devoluções neste mês** | Devoluções registradas desde o primeiro dia do mês atual. |
| **Alunos cadastrados** | Usuários com perfil `ALUNO`. |

### 16.2 Gráficos

- **Itens mais utilizados:** até cinco itens com maior quantidade total de empréstimos.
- **Empréstimos por localização:** total de empréstimos registrado em cada localização.

As barras são proporcionais: a maior barra da lista representa 100% do conjunto.

### 16.3 Empréstimos em atraso

A tabela final mostra:

- aluno;
- CPF de contato (formatado);
- item;
- localização;
- devolução prevista;
- dias de atraso.

Use essa lista para entrar em contato com o usuário e combinar a devolução.

Clique em **Atualizar** para recalcular os indicadores e a lista.

---

## 17. Mensagens de erro mais comuns

| Mensagem ou situação | Causa | Solução |
|---|---|---|
| **CPF ou senha incorretos.** | CPF ou senha não conferem. | Confira os dados e tente novamente. |
| **Este CPF já está cadastrado.** | Já existe uma conta com esse CPF. | Entre na conta existente ou procure a coordenação. |
| **A senha deve ter no mínimo 8 caracteres, com pelo menos uma letra e um número.** | Senha fora do padrão. | Escolha uma senha que atenda aos três requisitos. |
| **Sua sessão expirou. Entre novamente para continuar.** | Sessão encerrada ou expirada. | Entre novamente. |
| **Esta área é exclusiva do perfil administrador.** | Conta sem permissão administrativa. | Entre com uma conta de administrador. |
| **A data de retirada não pode ser no passado.** | Data anterior ao dia atual. | Escolha hoje ou uma data futura. |
| **Você já tem uma solicitação ativa deste item.** | Há pedido `SOLICITADO` ou `APROVADO` do mesmo item. | Aguarde a decisão ou cancele o pedido existente. |
| **Você tem empréstimo(s) em atraso.** | Um item retirado já venceu o prazo. | Devolva o item antes de criar outro pedido. |
| **Não há unidade disponível de ... a ...** | Todas as unidades estão comprometidas no período. | Escolha a próxima data livre ou outro item. |
| **Não há mais unidades livres deste item no período pedido.** | A disponibilidade mudou entre a solicitação e a aprovação. | Recuse o pedido ou combine com o aluno outra data. |
| **Informe o motivo da recusa, com pelo menos 5 caracteres.** | Motivo ausente ou curto demais. | Escreva uma causa clara que oriente o aluno. |
| **Como o item não voltou em boas condições, descreva a ocorrência.** | Estado diferente de `BOM` sem observação válida. | Registre o estado e descreva a ocorrência. |
| **Esta categoria possui item(ns) vinculado(s).** | A categoria ainda possui itens ativos ou inativos. | Mova ou desative os itens antes de excluí-la. |
| **Não foi possível falar com o servidor.** | Servidor indisponível ou conexão interrompida. | Confirme se o `npm start` continua em execução e verifique a conexão. |
| **Não foi possível iniciar o servidor.** | PostgreSQL desligado ou `DATABASE_URL` incorreta. | Inicie o PostgreSQL e confira o `.env`. |

As mensagens em vermelho na tela explicam a causa e, normalmente, também a ação esperada. Nos avisos temporários no canto da tela, leia a mensagem antes que ela desapareça.

---

## 18. Roteiro de demonstração sugerido

Este roteiro mostra o fluxo completo em poucos minutos.

### 18.1 Parte 1 — visitante e aluno

1. Abra `http://localhost:3000`.
2. Mostre os destaques da vitrine pública.
3. Filtre o catálogo por “Sensores”.
4. Clique em **Solicitar** e explique que o login é necessário.
5. Entre como `184.726.395-09`.
6. Abra um item, mostre a linha do tempo e escolha uma data futura.
7. Envie a solicitação e mostre o status **Solicitado** em **Meus empréstimos**.
8. Abra o sino e mostre as notificações.

### 18.2 Parte 2 — administrador

1. Saia e entre como `529.483.716-19`.
2. Abra **Administração** e mostre o pedido na fila.
3. **Aprovar** a solicitação e explique a nova verificação de disponibilidade.
4. **Registrar retirada**.
5. **Registrar devolução**, selecionando `BOM` ou outro estado.
6. Vá à aba **Itens**, mostre os dados e explique a desativação lógica.
7. Mostre uma etiqueta com QR code na página de um item.
8. Abra **Painel** e explique os indicadores e a tabela de atrasos.

### 18.3 Parte 3 — regra de negócio

Use o item do seed “Multímetro digital”, que começa em atraso, para mostrar:

- o bloqueio de Carlos para novas solicitações;
- o aviso no sino;
- Carlos e o item na tabela de atrasos;
- a diferença entre um item `RETIRADO` atrasado e um item `APROVADO` aguardando retirada.

---

## 19. Perguntas frequentes

### 19.1 Por que “Disponíveis agora” não é igual à disponibilidade da data escolhida?

“Disponíveis agora” responde à situação do dia de hoje. A consulta da data escolhida considera todo o período de sete dias, incluindo datas futuras já reservadas.

### 19.2 Posso escolher a data de devolução?

Não nesta versão. O sistema sempre usa sete dias a partir da data de retirada informada.

### 19.3 Posso renovar o prazo?

Não. A renovação de prazo não faz parte da versão atual.

### 19.4 O aluno devolve o item diretamente no sistema?

Não. O aluno leva o item ao laboratório e o administrador registra a devolução no sistema.

### 19.5 Por que o item continua aparecendo com quantidade zero?

Para manter o cadastro e o histórico. A quantidade zero indica que o item existe, mas não está em condições de uso.

### 19.6 Posso excluir um item que já foi emprestado?

Não pela interface. O item deve ser **desativado**, o que o retira do catálogo sem apagar seu histórico.

### 19.7 O sistema envia e-mail ao aluno?

Não. Os avisos aparecem no sino interno do sistema.

### 19.8 Posso criar um administrador pela tela?

Não. O cadastro público cria apenas perfil Aluno. O perfil Administrador é provisionado no banco, inicialmente pelo `seed.sql`.

### 19.9 Por que a fila e a lista administrativa carregam no máximo 50 registros?

A interface solicita até 50 registros por atualização. Para estruturas maiores, será necessário implementar paginação nessas telas administrativas.

### 19.10 Por que o botão de solicitação fica desabilitado quando todas as unidades estão emprestadas agora?

Na versão atual, o detalhe do item impede nova solicitação quando não há nenhuma unidade disponível no momento, mesmo que a linha do tempo mostre um período futuro livre. É necessário aguardar uma devolução ou corrigir a regra de bloqueio em uma versão futura.

---

## 20. Limitações da versão 1.0.0

- Não envia e-mail, SMS ou push.
- Não permite renovar prazos.
- Não permite upload de imagens ou termos de responsabilidade.
- Não oferece aplicativo móvel nativo.
- Não integra o sistema de patrimônio da UFAM.
- Não permite devolver vários itens em uma única solicitação.
- Não oferece reativação de item desativado na interface.
- Não oferece criação de conta administrativa pela interface.
- A fila e a tabela de itens administrativas carregam até 50 registros por atualização.
- O sino não executa a atualização automática de 30 segundos prevista no projeto; a lista é recarregada quando o sino é aberto.
- O aluno não altera a data de um pedido já enviado; deve cancelar e fazer uma nova solicitação.
- O estado de conservação do cadastro do item e o estado registrado na devolução são informações separadas.
- Quando todas as unidades estão emprestadas no momento, a página de detalhes bloqueia o pedido, ainda que exista período futuro livre.

---

## 21. Glossário rápido

| Termo | Significado |
|---|---|
| **Perfil** | Nível de acesso da conta: Aluno ou Administrador. |
| **Item** | Bem cadastrado que pode ser emprestado. |
| **Unidade** | Quantidade física disponível de um item. |
| **Empréstimo** | Registro do pedido e de todo o seu ciclo de vida. |
| **Solicitação** | Pedido criado pelo aluno, ainda aguardando decisão. |
| **Aprovação** | Reserva do item para o período solicitado. |
| **Retirada** | Registro de que o item realmente saiu do laboratório. |
| **Devolução** | Registro de que o item voltou, com estado de conservação. |
| **Atraso** | Empréstimo retirado cuja data prevista de devolução já passou. |
| **Período comprometido** | Intervalo reservado por um empréstimo aprovado ou retirado. |
| **Sino** | Painel de notificações internas da conta. |
| **Desativação lógica** | Retirar um item do catálogo sem apagar seu registro e histórico. |

---

## 22. Resumo em cinco passos

1. **Consulte** o item e sua linha do tempo.
2. **Solicite** informando a data da retirada.
3. **Acompanhe** o pedido em **Meus empréstimos**.
4. **Devolva** no prazo; se atrasar, devolva assim que possível para liberar novos pedidos.
5. Como administrador, **aprovar, registrar a retirada e a devolução**, mantendo o catálogo e o painel atualizados.

---

## 23. Documentos relacionados

Para aprofundar o funcionamento interno do sistema, consulte:

- [`00-descoberta.md`](00-descoberta.md) — problema, público e decisões de escopo;
- [`01-proposta.md`](01-proposta.md) — proposta funcional do projeto;
- [`02-requisitos.md`](02-requisitos.md) — regras de negócio e requisitos;
- [`03-api.md`](03-api.md) — contrato da API;
- [`04-adrs.md`](04-adrs.md) — decisões de arquitetura;
- [`05-matriz-de-testes.md`](05-matriz-de-testes.md) — cobertura dos testes;
- [`06-relatorio-tecnico.md`](06-relatorio-tecnico.md) — relatório técnico;
- [`07-roteiro-defesa.md`](07-roteiro-defesa.md) — roteiro de apresentação;
- [`../README.md`](../README.md) — instalação, scripts e estrutura do projeto.
