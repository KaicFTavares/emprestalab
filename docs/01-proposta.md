---
titulo: EmprestaLab
subtitulo: Sistema web de gestão de empréstimos de componentes e equipamentos de laboratório
autor: Kaic Fernandes Tavares
matricula: 22351495
curso: Engenharia de Software
disciplina: Programação Web
professor: Prof. Antônio Alberto
cidade: Itacoatiara – AM
ano: 2026
natureza: Proposta de trabalho apresentada à disciplina de Programação Web, do Curso de Engenharia de Software do Instituto de Ciências Exatas e Tecnologia da Universidade Federal do Amazonas, como requisito parcial de avaliação.
resumo: Este documento apresenta a proposta de um sistema web para a gestão de empréstimos de componentes e equipamentos de laboratório no Instituto de Ciências Exatas e Tecnologia da Universidade Federal do Amazonas. O problema foi identificado a partir de uma situação concreta: durante uma disciplina de sistemas embarcados, a falta de um componente levou à procura informal por colegas e professores, sem que houvesse registro de disponibilidade, localização ou responsável pelos itens. A proposta delimita escopo, requisitos, regras de negócio e modelo de dados, com diagrama entidade-relacionamento e modelo relacional para PostgreSQL. A solução emprega Node.js com Express no back-end, HTML5, CSS3 e JavaScript com Fetch API no front-end e autenticação por sessão. Como resultado esperado, o sistema deve permitir localizar itens disponíveis, solicitar empréstimos, registrar retiradas e devoluções e acompanhar atrasos, oferecendo indicadores de uso para a coordenação dos laboratórios.
palavras_chave: Engenharia de software; sistema web; empréstimo de equipamentos; modelagem de dados; PostgreSQL.
---

## 1 INTRODUÇÃO

### 1.1 Contexto e problema

Durante a disciplina de Sistemas Embarcados, eu e uma colega precisávamos montar um projeto prático. As peças foram compradas com recursos próprios, mas, no momento da montagem, faltou um componente. A partir daí, começou uma procura informal: perguntar a colegas, procurar professores e tentar descobrir quem, no Instituto de Ciências Exatas e Tecnologia (ICET), teria o item disponível. O problema só foi resolvido quando um professor do curso emprestou o componente.

A situação evidencia uma lacuna de informação, e não de recursos. Componentes e equipamentos de uso compartilhado — sensores, microcontroladores, cabos, fontes, multímetros, kits de robótica e impressoras 3D — circulam entre laboratórios, salas e responsáveis, mas não existe um registro único que informe o que existe, onde está e se está disponível. O controle atual é informal: mensagens em grupos de aplicativos, anotações em caderno ou apenas a memória de quem realizou a entrega.

Desse cenário decorrem cinco consequências recorrentes:

- não se sabe o que existe, onde está e com quem está cada item;
- um mesmo item pode ser prometido a duas pessoas no mesmo período;
- atrasos e perdas não geram histórico nem consequência;
- alunos compram novamente peças que já existem no campus;
- a coordenação não dispõe de indicadores de demanda, uso ou perdas.

O sistema proposto não depende de convênio com um laboratório específico: a localização de cada item é um campo cadastrável (laboratório, sala ou responsável), o que permite adoção gradual por qualquer espaço do ICET, sem exigir integração institucional prévia.

### 1.2 Justificativa

O problema é real, local e delimitado, o que permite construir uma solução completa de aplicação web em vez de um sistema de cadastro genérico. A verificação de disponibilidade de um item em um período constitui uma regra de negócio observável, que exige consulta SQL com junção, agregação e comparação de datas, além de controle de acesso por perfil — elementos coerentes com os conteúdos da disciplina e com a recomendação de Sommerville (2019) de priorizar requisitos verificáveis e um escopo mínimo consistente.

A alternativa de adquirir uma solução pronta não se aplica: não há produto comercial voltado ao controle de empréstimos de componentes em um instituto específico, e uma planilha compartilhada não oferece controle de acesso, fluxo de aprovação nem histórico confiável. O custo de infraestrutura é nulo, pois a aplicação executa em um único servidor Node.js com banco PostgreSQL local.

### 1.3 Objetivos

O objetivo geral é desenvolver um sistema web que registre, controle e dê visibilidade ao empréstimo de componentes e equipamentos de laboratório do ICET.

Os objetivos específicos são:

- modelar o domínio de empréstimos, com usuários, categorias, itens e empréstimos;
- implementar autenticação com controle de acesso por perfil;
- permitir a consulta de itens por nome, categoria, localização e disponibilidade;
- registrar solicitações, aprovações, retiradas e devoluções;
- calcular disponibilidade por período e identificar empréstimos em atraso;
- disponibilizar indicadores de uso para a coordenação dos laboratórios.

## 2 PÚBLICO-ALVO E PERFIS DE ACESSO

O sistema atende três grupos: discentes que desenvolvem projetos práticos, professores e técnicos que emprestam materiais e a coordenação dos laboratórios. Para manter a interface simples e o escopo viável, esses grupos são representados por dois perfis, apresentados no Quadro 1.

[quadro: Perfis de acesso e permissões | 18,40,42]
| Perfil | Descrição | Permissões |
|---|---|---|
| Aluno | Discente que necessita de um componente ou equipamento | Consultar o catálogo, solicitar empréstimo, acompanhar prazo e registrar devolução |
| Administrador | Técnico, professor responsável ou coordenação | Gerenciar categorias, itens e usuários; aprovar ou recusar solicitações; registrar retirada e devolução; consultar indicadores |

## 3 ESCOPO

### 3.1 Funcionalidades incluídas

O escopo funcional compreende:

- autenticação com cadastro, login, logout e controle de acesso por perfil;
- cadastro de categorias e de itens, com criação, leitura, atualização e exclusão lógica;
- registro de localização, quantidade total e estado de conservação de cada item;
- busca e filtros por nome, categoria, localização e disponibilidade;
- solicitação de empréstimo com período de retirada e devolução prevista;
- aprovação ou recusa da solicitação pelo administrador;
- registro de retirada e de devolução, com observação sobre o estado do item;
- controle de atraso e bloqueio de novas solicitações para usuários em atraso;
- painel com indicadores de empréstimos ativos, atrasados e itens mais utilizados;
- histórico de empréstimos por usuário e por item.

### 3.2 Itens fora do escopo

A delimitação negativa do escopo é tão importante quanto a positiva, pois protege o prazo de entrega. Ficam fora desta versão: pagamento, cobrança de multa ou qualquer transação financeira; envio automático de e-mail, mensagem de texto ou notificação push; upload de fotografias, termos assinados ou documentos; aplicativo mobile nativo; integração com o sistema oficial de patrimônio da UFAM; reserva de salas e laboratórios; renovação de prazo e registro completo de auditoria. Esses itens podem compor uma versão futura, mas não são necessários para que o sistema gere valor.

## 4 REGRAS DE NEGÓCIO

As regras de negócio definem as decisões que o sistema deve garantir independentemente da interface. Elas foram numeradas e serão implementadas no servidor, de modo que não possam ser contornadas por manipulação do navegador. O Quadro 2 apresenta o conjunto inicial.

[quadro: Regras de negócio do EmprestaLab | 12,88]
| Código | Regra |
|---|---|
| RN01 | O e-mail do usuário é único no sistema. |
| RN02 | A senha é armazenada apenas como hash (bcrypt), nunca em texto puro. |
| RN03 | Apenas o perfil Administrador aprova, recusa, registra retirada e devolução. |
| RN04 | Um empréstimo só é aprovado se houver unidade disponível no período solicitado. |
| RN05 | O prazo padrão é de 7 dias corridos, contados a partir da retirada. |
| RN06 | Usuário com empréstimo atrasado não pode abrir nova solicitação. |
| RN07 | A devolução registra data e estado de conservação do item. |
| RN08 | Itens com histórico de empréstimo não são apagados fisicamente (exclusão lógica). |
| RN09 | Itens com quantidade zero permanecem visíveis, mas indisponíveis para solicitação. |

A RN04 é a regra central do domínio. A disponibilidade de um item em um intervalo é calculada pela diferença entre a quantidade total cadastrada e a soma das unidades comprometidas em empréstimos ativos cujo período se sobrepõe ao solicitado. A consulta exige junção entre as tabelas de empréstimos e de itens, agregação e comparação de datas — operações que justificam o uso de um banco relacional.

## 5 MODELAGEM DE DADOS

### 5.1 Diagrama entidade-relacionamento

O modelo conceitual foi elaborado com a notação de Chen, na qual entidades são representadas por retângulos, relacionamentos por losangos e cardinalidades por rótulos junto às linhas, conforme Elmasri e Navathe (2011). A Figura 1 apresenta o diagrama do EmprestaLab.

[figura: Diagrama entidade-relacionamento do EmprestaLab, em notação de Chen](img/der.png)

O modelo possui quatro entidades. Um **usuário** realiza vários **empréstimos**, caracterizando um relacionamento 1:N. Um **item** pertence a uma **categoria**, também em 1:N, e participa de vários empréstimos ao longo do tempo. O relacionamento *aprova* representa o vínculo entre o usuário administrador e os empréstimos que ele autorizou; por ser o mesmo conjunto de entidades, ele é representado como um segundo relacionamento entre usuário e empréstimo, com cardinalidade 1:N.

### 5.2 Modelo relacional

A tradução para o modelo relacional resulta em quatro tabelas, cujas chaves primárias são identificadores artificiais e cujas chaves estrangeiras preservam os relacionamentos do modelo conceitual. A Figura 2 apresenta o esquema resultante, com a indicação de chave primária (PK), de chave estrangeira (FK) e de restrição de unicidade (UNIQUE).

[figura: Modelo relacional do EmprestaLab para PostgreSQL](img/modelo-relacional.png)

O Quadro 3 detalha as restrições de integridade que serão declaradas no script de criação do banco.

[quadro: Restrições de integridade do modelo relacional | 17,20,23,40]
| Tabela | Chave primária | Chaves estrangeiras | Restrições |
|---|---|---|---|
| usuarios | id | — | email UNIQUE e NOT NULL; perfil restrito a ALUNO ou ADMIN |
| categorias | id | — | nome UNIQUE e NOT NULL |
| itens | id | categoria_id → categorias(id) | quantidade_total maior ou igual a zero; ativo com valor padrão verdadeiro |
| emprestimos | id | usuario_id, item_id e aprovador_id | status restrito aos valores do fluxo; data_prevista posterior à data de retirada |

### 5.3 Decisões de modelagem

Três decisões merecem registro por afetarem diretamente a implementação:

- **Atraso calculado, não armazenado.** A situação de atraso é obtida pela comparação entre a data prevista e a data corrente. Armazenar um campo de atraso criaria dado derivado sujeito a inconsistência, pois dependeria de atualização periódica.
- **Exclusão lógica de itens.** Itens com histórico não são removidos fisicamente, preservando a integridade do histórico de empréstimos. A remoção apenas marca o registro como inativo.
- **Um item por empréstimo.** Cada empréstimo referencia um único item, o que simplifica o fluxo de aprovação e a interface. Empréstimos com múltiplos itens ficam previstos para uma versão posterior.

## 6 TECNOLOGIAS E ARQUITETURA

### 6.1 Stack tecnológica

A escolha das tecnologias prioriza os fundamentos exigidos na disciplina e a possibilidade de compreender e defender cada trecho do código. O Quadro 4 resume a stack.

[quadro: Tecnologias adotadas e respectivas funções | 20,34,46]
| Camada | Tecnologia | Função no sistema |
|---|---|---|
| Front-end | HTML5 semântico, CSS3 e JavaScript (ES6) com Fetch API | Estrutura, apresentação responsiva, validação no cliente e comunicação com a API |
| Back-end | Node.js com Express | Rotas REST, middlewares de autenticação e regras de negócio |
| Banco de dados | PostgreSQL com driver pg | Persistência relacional, integridade referencial e consultas agregadas |
| Autenticação | express-session e bcrypt | Sessão no servidor e armazenamento de senha com hash |
| Configuração | dotenv | Credenciais e parâmetros fora do código-fonte |
| Versionamento | Git e GitHub | Histórico incremental de commits e documentação do projeto |

Optou-se por não utilizar framework de front-end, como React ou Vue. A decisão mantém o foco nos fundamentos de manipulação do DOM e de integração assíncrona exigidos na disciplina, reduz a quantidade de dependências e garante que o autor consiga explicar cada função implementada durante a arguição.

### 6.2 Arquitetura em camadas

A aplicação adota um monólito organizado em camadas, no qual cada camada tem uma responsabilidade definida, conforme proposto por Sommerville (2019) para sistemas de pequeno porte que precisam de clareza e facilidade de manutenção. A Figura 3 ilustra a organização.

[figura: Arquitetura em camadas do EmprestaLab](img/arquitetura.png)

As requisições partem do navegador e chegam às rotas do Express. Os middlewares tratam de autenticação, autorização e validação; os controllers interpretam a requisição e devolvem a resposta; os services concentram as regras de negócio, como a verificação de disponibilidade; e os repositories isolam o acesso ao banco, executando consultas parametrizadas. Essa separação evita que a regra de negócio fique misturada ao código de acesso a dados e facilita a identificação de erros.

## 7 CRITÉRIOS DE SUCESSO

A avaliação do resultado será feita por critérios observáveis, não por impressão subjetiva:

- o fluxo completo deve funcionar de ponta a ponta: cadastro, login, busca, solicitação, aprovação e devolução;
- todas as rotas devem validar a entrada no servidor e retornar códigos HTTP adequados, incluindo respostas 400, 401, 403, 404 e 409;
- as consultas SQL devem ser integralmente parametrizadas, sem concatenação de valores;
- as senhas devem ser armazenadas exclusivamente como hash;
- as consultas locais devem apresentar tempo de resposta p95 inferior a 500 milissegundos;
- as mensagens de erro devem indicar a causa e a ação esperada, seguindo as recomendações de Nielsen (1994) para prevenção e recuperação de erros.

## 8 RISCOS E MITIGAÇÃO

Os riscos foram classificados por probabilidade e impacto, conforme o Quadro 5. A mitigação é tratada como parte do planejamento, e não como contingência improvisada.

[quadro: Riscos do projeto e ações de mitigação | 40,22,38]
| Risco | Probabilidade × impacto | Mitigação |
|---|---|---|
| Crescimento do escopo durante o desenvolvimento | Alta × alto | Escopo congelado nesta proposta; funcionalidades novas são registradas para a versão 2 |
| Erro na regra de disponibilidade, com sobreposição de períodos | Média × alto | Casos de teste com períodos que se sobrepõem, que se encostam e que não se sobrepõem |
| Falha na demonstração por ausência de dados | Média × médio | Script de carga com categorias, itens e usuários de exemplo |
| Interrupção por indisponibilidade do único desenvolvedor | Média × médio | Escopo obrigatório enxuto e entregas incrementais com folga antes do prazo |

## 9 CONSIDERAÇÕES FINAIS

A proposta parte de um problema concreto e delimitado, identifica os usuários afetados, define o escopo e as regras de negócio e apresenta a modelagem de dados e a arquitetura da aplicação. O conjunto é compatível com o prazo da disciplina e com a realização individual do trabalho, além de permitir verificação objetiva na apresentação: o sistema deverá demonstrar o fluxo completo de um empréstimo, desde a consulta de disponibilidade até a devolução do item.

As próximas etapas consistem em detalhar os requisitos funcionais e não funcionais, especificar o mapa de rotas da API, construir os protótipos de interface e implementar a aplicação em incrementos, com registro do histórico de commits no repositório do projeto.

## REFERÊNCIAS

ELMASRI, R.; NAVATHE, S. B. **Sistemas de banco de dados**. 6. ed. São Paulo: Pearson Addison Wesley, 2011.

NIELSEN, J. **Usability engineering**. San Francisco: Morgan Kaufmann, 1994.

OPENJS FOUNDATION. **Express 5.x documentation**. 2024. Disponível em: https://expressjs.com/. Acesso em: 19 nov. 2026.

POSTGRESQL GLOBAL DEVELOPMENT GROUP. **PostgreSQL 16 documentation**. 2024. Disponível em: https://www.postgresql.org/docs/. Acesso em: 19 nov. 2026.

SOMMERVILLE, I. **Engenharia de software**. 10. ed. São Paulo: Pearson, 2019.
