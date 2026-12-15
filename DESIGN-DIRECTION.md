# DESIGN-DIRECTION.md — AcademiaFlow

Documento oficial de direção visual, arquitetura de informação e regras de frontend do **AcademiaFlow** (Camada de Visão).
A **Camada de Domínio (`src/domain/`)** permanece 100% pura e intocada — toda regra de negócio continua nas classes orientadas a objetos.

---

## 1. Ficha de Direção (Fase 0)

- **Domínio & Usuário:** Sistema acadêmico de organização de atividades, trabalhos em grupo e lembretes para estudantes de ADS (uso em PC no laboratório/estudo e celular no dia a dia).
  - *Tarefa mais frequente:* consultar o que vence nos próximos dias, concluir atividades, avançar etapas/checklists e checar lembretes fixados.
  - *Tarefa mais crítica:* identificar entregas em atraso sem ambiguidade e cadastrar prazos/etapas sem perder dados.
- **Temperamento:** Energético, organizado e acolhedor com progresso visível — sem poluição visual e sem parecer template genérico de IA.
- **Modelo Base Único:** **Material 3 Expressive (modo contido para sistema de trabalho)** — única gramática do projeto (superfícies tonais em níveis, *connected button groups*, contraste entre botões arredondados e contêineres estruturados, elevação por tom antes de sombra).
- **Densidade:** Confortável (mais respirável no Início e Mural; levemente mais densa na lista Master-Detail de Disciplinas).
- **Tema:** Claro por padrão + alternância para Escuro real (dois conjuntos completos de tokens semânticos; no escuro, elevação por luz sobre `#141313` — nunca `#000000` chapado).
- **Cor & Método:**
  - Base fornecida: **`#FF4229`** (Laranja-vermelho vibrante), **`#FFFFFF`** (Branco) e **`#000000` / `#111111`** (Preto/Tinta).
  - **4ª cor derivada pela Proporção Áurea (`H − 137.5°`, calibrada em OKLCH):** **`#0A36B8`** (Azul Royal Áureo, contraste `9.41:1` AAA com branco) para progresso, etapas e ações secundárias.
  - **Guarda-corpo WCAG AA:** texto sobre `#FF4229` usa `#0A0A0A` (`6.06:1` ✓ AA); textos laranja sobre branco usam `#C92C18` (`5.44:1` ✓ AA); atraso/erro usa bordô escuro `#8C1D24` para nunca competir com o botão primário `#FF4229`.
- **Tipografia:**
  - *Display / Títulos:* `Plus Jakarta Sans` (pesos 600–700, tracking fechado).
  - *Corpo / Interface:* `IBM Plex Sans` (pesos 400–600, `line-height: 1.5`, prosa limitada a `65ch`).
  - *Monoespaçada (uso restrito):* `JetBrains Mono` **somente** em códigos de disciplina (`ADS0304`) e números/datas tabulares (`font-variant-numeric: tabular-nums`).
- **Forma & Raio Óptico Aninhado (`R_externo = R_interno + padding`):**
  - Contêiner de seção externo: `20px` com `8px` de padding → superfície interna da lista: `12px` (`12 + 8 = 20`).
  - Linha selecionada/hover dentro da lista (`12px`, `4px` de respiro): `8px` (`8 + 4 = 12`).
  - Grupo de botões conectados (*segmented*): `14px` externo (`4px` de padding) → segmento `10px` (`10 + 4 = 14`), mudando para `999px` quando ativo (tática M3 Expressive).
  - Modal / Dialog: `24px` externo (`12px` de padding/ritmo para inputs de `12px`); Bottom Sheet mobile: `24px 24px 0 0`.
  - Checkbox: `6px`. Botões de ação primária / indicador de navegação M3: `999px`.
- **Movimento (60 FPS, compositor-only):**
  - Padrão de trabalho: apenas `transform` e `opacity`.
  - Hover/press: `100ms` (`scale(0.97)`). Entradas: `180–220ms` `ease-out`. Saídas: `140ms` `ease-in` (~30% mais rápidas). Overlays: `260ms`.
  - Respeito estrito a `@media (prefers-reduced-motion: reduce)`.
- **Navegação (Desktop × Mobile):**
  - *Desktop (`>= 960px`):* Sidebar fixa à esquerda (3 destinos + atalho de disciplinas) + área principal (Master-Detail na tela de Disciplinas).
  - *Mobile (`< 960px`):* Barra inferior fixa com 3 destinos rotulados (*Início*, *Disciplinas*, *Mural*) + botão `+ Novo` no cabeçalho/zona acessível + lista → detalhe em tela cheia com preservação de scroll e filtros.
- **Proibições explícitas (1ª e 2ª onda anti-IA):**
  - Zero glassmorphism (`backdrop-filter: blur`), zero gradiente roxo/índigo, zero badges/pílulas coloridas em todo metadado, zero card-dentro-de-card-dentro-de-card, zero emoji como ícone, zero formulário permanente ocupando o topo da lista, zero clichês de 2ª onda (eyebrow em caixa alta espaçada em todo título, numeração `01/02/03`, mono em tudo).

---

## 2. Arquitetura de Informação (Fase 1)

Substituição da tela única sobrecarregada por **3 destinos limpos** + **Divulgação Progressiva (máx. 2 níveis)**:

1. **Início (Painel Geral):**
   - Contadores do `PainelEstudante` (Pendentes, Em atraso, Concluídas, Semana, Mês).
   - Exceções primeiro: lista de **Em atraso** (clicar abre a disciplina já com o item selecionado).
   - **Próximos prazos (7 dias)**, faixa compacta de **Lembretes fixados** (Seção 3.4) e **Andamento por disciplina** (com taxa de conclusão).
2. **Disciplinas (Master-Detail):**
   - Cabeçalho com metadados (`Professor`, `Sala/Link`, `Horário`) e métricas (`total atividades · % concluído`).
   - Barra compacta de busca na disciplina, filtro (*Connected Button Group*) e ordenação/origem.
   - **Nível 1 (Lista):** apenas checkbox/estado, título completo (sem truncar), código/origem e prazo.
   - **Nível 2 (Painel lateral no PC / Tela cheia no celular):** resumo polimórfico (`obterExibicaoFormatada()`), descrição completa, checklist interativo + adicionar passo, etapas da equipe + progresso + adicionar etapa, fixar/arquivar e excluir (com modal explícito).
   - **Criação sob demanda:** `+ Nova atividade` e `+ Novo lembrete` abrem em modal (PC) / *bottom sheet* (celular).
   - **Arquivados:** seção recolhível (`<details>`) no rodapé da lista.
3. **Mural & Busca:**
   - Busca global (`buscarGlobalPorTexto()`) dedicada com contagem e limpeza em 1 clique.
   - Mural de lembretes fixados (`obterMuralLembretesFixados()`) com ações rápidas e botão `+ Novo lembrete`.

---

## 3. Regras de Estado, URL e Acessibilidade

- **URL como estado:** sincroniza `tela`, `disciplina`, `item`, `filtro`, `ordem` e `busca` via `URLSearchParams`.
- **Undo vs. Confirmação:** ações reversíveis no domínio (`alternarFixacao`, `alternarArquivamento`, `alternarItemChecklist`) executam imediatamente com toast **Desfazer (6s)**; ação irreversível (`removerItem`) usa modal de confirmação explícita (*"Excluir permanentemente"*).
- **Acessibilidade (WCAG 2.2 AA):** `:focus-visible` nítido, alvos mínimos `44×44px`, `<label>` persistente acima de todo input, erros inline ligados por `aria-describedby` + `aria-invalid="true"`, `role="alert"` em erros críticos e `aria-live="polite"` em toasts.
