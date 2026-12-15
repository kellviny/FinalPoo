# AcademiaFlow — Organização de Atividades e Lembretes Acadêmicos

Trabalho Final da disciplina de **Programação Orientada a Objetos (POO)** com **TypeScript** — Tecnologia em Análise e Desenvolvimento de Sistemas (ADS) — Prof. Iallen Gábio.

---

## 1. Sobre o projeto

O **AcademiaFlow** organiza a rotina de estudos em **Workspaces por Disciplina**. Em cada disciplina o estudante cadastra atividades práticas (do professor ou de autoestudo), trabalhos em grupo e lembretes. O **Painel Geral** reúne tudo: contadores de produtividade, atividades em atraso, prazos dos próximos 7 dias, pendentes por disciplina, busca global e o mural de lembretes fixados.

O foco é a modelagem orientada a objetos (encapsulamento, herança, polimorfismo, composição e agregação) com separação estrita entre **Domínio** e **Visão**.

---

## 2. Como executar

Pré-requisito: **Node.js 18 ou superior**.

```bash
git clone https://github.com/kellviny/FinalPoo.git
cd FinalPoo
npm install
npm start
```

O `npm start` sobe o servidor de desenvolvimento (Parcel) e abre a aplicação no navegador.

| Comando | O que faz |
|---|---|
| `npm start` | Servidor de desenvolvimento (Parcel), abrindo o navegador |
| `npm run typecheck` | Verificação de tipos com `strict: true`, sem `any` |
| `npm run build` | Verifica os tipos e gera a versão de produção em `dist/` |

---

## 3. Arquitetura: Domínio × Visão

```text
FinalPoo/
├── DESIGN-DIRECTION.md         # Direção visual (Material 3 Expressive) e UX
├── docs/
│   ├── diagrama-classes.puml   # Diagrama de classes (PlantUML)
│   └── diagrama-classes.png    # Imagem exportada do diagrama
├── src/
│   ├── domain/                 # CAMADA DE DOMÍNIO: classes puras, sem DOM
│   │   ├── types.ts            # Tipos auxiliares (OrigemAtividade, ItemChecklist, EtapaTrabalho)
│   │   ├── ItemAcademico.ts    # Classe base abstrata
│   │   ├── AtividadePratica.ts # Atividade individual (professor ou autoestudo)
│   │   ├── TrabalhoEmGrupo.ts  # Trabalho em equipe, com etapas
│   │   ├── Lembrete.ts         # Aviso fixável e arquivável
│   │   ├── Workspace.ts        # Disciplina: compõe e gerencia os itens
│   │   ├── PainelEstudante.ts  # Painel Geral: agrega as disciplinas
│   │   └── index.ts            # Exportações do domínio
│   └── view/                   # CAMADA DE VISÃO: tela e eventos
│       ├── app.ts              # Carrega os dados e chama o domínio
│       ├── persistencia.ts     # Lê e grava no LocalStorage (converte dados ↔ objetos)
│       ├── tokens.css          # Tokens semânticos em 3 camadas (Claro e Escuro)
│       └── styles.css          # Layout responsivo e componentes M3 Expressive
├── dados-iniciais.json         # Cenário de demonstração (4 disciplinas de ADS)
└── index.html
```

**Regras de ouro**
1. **O Domínio não conhece a Visão:** nenhum arquivo de `src/domain/` usa `document`, `window`, `alert()` ou `localStorage`.
2. **A Visão delega as regras ao Domínio:** a tela não decide atraso, ordenação nem filtro; ela chama os métodos do domínio e mostra o resultado.

### Dados de demonstração e LocalStorage

- Na **primeira abertura**, a tela carrega o `dados-iniciais.json` (4 disciplinas, com atividades, trabalhos em grupo e lembretes).
- A partir daí, tudo o que o usuário cadastra ou altera é gravado no **LocalStorage** do navegador (chave `academiaflow:v1`) e recarregado nas próximas aberturas.
- Para **voltar ao cenário original**, limpe o LocalStorage do site (DevTools → Application → Local Storage → Clear) e recarregue a página.
- As datas do `dados-iniciais.json` foram ajustadas tomando **15/12/2026** como referência. Em outro dia, os prazos "dos próximos 7 dias" e os atrasos mudam de acordo com a data atual.

---

## 4. Diagrama de classes

O diagrama está em [`docs/diagrama-classes.puml`](docs/diagrama-classes.puml) e documenta as classes do domínio, seus atributos, visibilidades, métodos e relacionamentos:

- `ItemAcademico` é abstrata; `AtividadePratica` e `Lembrete` a estendem, e `TrabalhoEmGrupo` estende `AtividadePratica`.
- `Workspace` **compõe** seus itens (um item não existe fora da sua disciplina).
- `PainelEstudante` **agrega** os workspaces (a disciplina existe por conta própria).

![Diagrama de classes](docs/diagrama-classes.png)

---

## 5. Decisões de modelagem

- **`TrabalhoEmGrupo` herda de `AtividadePratica`:** o enunciado diz que ele herda os atributos e prazos de uma atividade, então prazo e conclusão não são duplicados.
- **Quando um `Lembrete` está pendente:** só quando tem data de aviso futura e não está arquivado; sem isso, lembrete não é obrigação de entrega.
- **Lembretes não entram nas métricas:** total de atividades, taxa de conclusão e contadores usam `contaComoAtividade()`, que é `false` no `Lembrete`.
- **Listas de pendentes, concluídos e em atraso só têm atividades:** um lembrete com aviso futuro segue pendente pelo `Lembrete.estaPendente()`, mas não entra nessas listas, para a tela bater com os contadores do painel.
- **Título com limite de tamanho:** além de obrigatório, o título aceita no máximo `ItemAcademico.TAMANHO_MAXIMO_TITULO` (120) caracteres. A tela usa o mesmo valor no `maxLength` e o CSS quebra palavras longas para não estourar o cartão.
- **Descrição opcional, mas validada:** o título é obrigatório; a descrição pode ficar vazia (um lembrete rápido pode não ter texto), mas precisa ser texto e ter no máximo `ItemAcademico.TAMANHO_MAXIMO_DESCRICAO` (1000) caracteres.
- **Ordenar por origem:** `ordenarAtividadesPorOrigem()` põe as demandas do professor antes das metas de autoestudo e ordena cada grupo por prazo. Os filtros por origem continuam disponíveis para ver um grupo só.
- **Semana e mês nos contadores:** "Concluídas na semana" conta os últimos 7 dias; "Concluídas no mês" conta o mês do calendário atual (do dia 1º até agora), por `contarConcluidasNoMesAtual()`.
- **Busca sem arquivados:** `buscarPorTexto()` (na disciplina e no painel global) procura só nos itens ativos, com o mesmo critério de `listarItensAtivos()`.
- **Sem `instanceof` por tipo:** a coleção polimórfica é percorrida por métodos da hierarquia (`estaPendente()`, `obterExibicaoFormatada()`, `estaArquivado()`, `comoAtividade()`).

---

## 6. Integrantes e responsabilidades

| Integrante | GitHub | Principais contribuições |
|---|---|---|
| Francisco Kellviny Cruz Feitosa | [@kellviny](https://github.com/kellviny) | Estrutura inicial do projeto (ambiente, camadas, esqueleto das classes), `dados-iniciais.json` e primeira versão da tela |
| Isabele Rodrigues de Souza | [@isarodrr](https://github.com/isarodrr) | Arquivamento de lembretes, contadores e navegação do Painel Geral, ordenação e filtro por origem, edição de checklist e etapas, busca global e mural de fixados na tela |
| Fredson Anderson Andrade Silva Medeiros | [@fredszn](https://github.com/fredszn) | `TrabalhoEmGrupo` (etapas e progresso), métricas do `Workspace`, contadores por período, lembretes fixados, formulário de atividades |
| Thalyson Whendell Silva Nascimento | [@ThalysonWh](https://github.com/ThalysonWh) | Validações de datas e de conclusão, regras de inclusão do `Workspace` |

---

## 7. Como contribuir

1. Crie uma branch para a sua tarefa: `git checkout -b feat/nome-da-tarefa`
2. Faça commits pequenos e objetivos, no padrão `tipo(escopo): descrição`.
3. Antes de abrir o pull request, rode `npm run typecheck`.
4. Se a mudança tocar o domínio, atualize o `docs/diagrama-classes.puml` no mesmo PR.
