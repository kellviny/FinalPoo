import dadosIniciaisJson from "../../dados-iniciais.json";
import {
  AtividadePratica,
  DadosIniciais,
  ItemAcademico,
  Lembrete,
  OrigemAtividade,
  PainelEstudante,
  TrabalhoEmGrupo,
  Workspace,
} from "../domain";
import { carregarPainelSalvo, criarPainelAPartirDeDados, salvarPainel } from "./persistencia";

/**
 * Camada de Visão — Ponto de entrada da aplicação.
 * Responsável por carregar os dados iniciais (ou LocalStorage), instanciar os
 * objetos puros da Camada de Domínio e atualizar o DOM.
 */
type Tela = "painel" | "workspace";
type FiltroWorkspace = "todos" | "pendentes" | "concluidas" | "fixados";
type OrdenacaoWorkspace = "padrao" | "prazo" | "cadastro" | "origem" | OrigemAtividade;

const painel = iniciarPainel();
let workspaceSelecionado: Workspace | undefined;

function iniciarPainel(): PainelEstudante {
  // Usa os dados salvos no navegador; sem nada salvo (ou dados inválidos), usa os iniciais
  const salvo = carregarPainelSalvo();
  if (salvo !== undefined) {
    return salvo;
  }
  return criarPainelAPartirDeDados(dadosIniciaisJson as DadosIniciais);
}

function mostrarTela(tela: Tela): void {
  for (const nome of ["painel", "workspace"] as Tela[]) {
    const secaoEl = document.getElementById(`tela-${nome}`);
    const navEl = document.getElementById(`nav-${nome}`);
    if (secaoEl) secaoEl.hidden = nome !== tela;
    if (navEl) navEl.classList.toggle("ativo", nome === tela);
  }

  window.scrollTo({ top: 0 });
}

function criarContador(rotulo: string, valor: number, modificador: string): HTMLElement {
  const card = document.createElement("div");
  card.className = `contador contador-${modificador}`;

  const numero = document.createElement("strong");
  numero.className = "contador-valor";
  numero.textContent = String(valor);

  const texto = document.createElement("span");
  texto.className = "contador-rotulo";
  texto.textContent = rotulo;

  card.append(numero, texto);
  return card;
}

function renderizarContadores(): void {
  const contadoresEl = document.getElementById("painel-contadores");
  if (!contadoresEl) return;

  contadoresEl.innerHTML = "";
  contadoresEl.append(
    criarContador("Pendentes", painel.contarAtividadesPendentes(), "pendente"),
    criarContador("Concluídas", painel.contarAtividadesConcluidas(), "concluida"),
    criarContador("Em atraso", painel.contarAtividadesEmAtraso(), "atraso"),
    criarContador("Concluídas na semana", painel.contarConcluidasNosUltimosDias(7), "concluida"),
    criarContador("Concluídas no mês", painel.contarConcluidasNoMesAtual(), "concluida")
  );
}

function renderizarPendentesPorDisciplina(): void {
  const containerEl = document.getElementById("painel-pendentes-disciplina");
  if (!containerEl) return;

  containerEl.innerHTML = "";

  for (const workspace of painel.listarWorkspaces()) {
    const linha = document.createElement("li");
    linha.className = "pendente-disciplina";
    linha.textContent =
      `${workspace.getCodigo()} — ${workspace.getNome()}: ${workspace.contarAtividadesPendentes()}` +
      ` pendente(s) • ${workspace.calcularTaxaConclusao()}% concluído`;
    containerEl.appendChild(linha);
  }
}

function formatarData(data: Date): string {
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function descreverPrazo(atividade: AtividadePratica): string {
  const dias = atividade.calcularDiasRestantes();

  if (atividade.verificarSeAtrasada()) {
    return dias === 0 ? "venceu hoje" : `${Math.abs(dias)} dia(s) de atraso`;
  }

  if (dias === 0) return "vence hoje";
  if (dias === 1) return "vence amanhã";
  return `faltam ${dias} dias`;
}

/**
 * Cada destaque é um botão: clicar leva para a disciplina do item, que é o
 * que liga o Painel Geral às outras telas.
 */
function criarDestaque(atividade: AtividadePratica): HTMLElement {
  const workspace = painel.buscarWorkspacePorCodigo(atividade.getWorkspaceId());

  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "item-card destaque-item";

  const titulo = document.createElement("strong");
  titulo.textContent = atividade.getTitulo();

  const meta = document.createElement("small");
  meta.className = "destaque-meta";
  meta.textContent = [
    workspace ? `${workspace.getCodigo()} — ${workspace.getNome()}` : atividade.getWorkspaceId(),
    formatarData(atividade.getDataLimite()),
    descreverPrazo(atividade),
  ].join(" • ");

  botao.append(titulo, meta);
  if (workspace) {
    botao.addEventListener("click", () => abrirWorkspace(workspace));
  } else {
    botao.disabled = true;
  }

  return botao;
}

function renderizarListaDestaques(containerId: string, atividades: AtividadePratica[], vazio: string): void {
  const containerEl = document.getElementById(containerId);
  if (!containerEl) return;

  containerEl.innerHTML = "";

  if (atividades.length === 0) {
    const aviso = document.createElement("p");
    aviso.className = "vazio";
    aviso.textContent = vazio;
    containerEl.appendChild(aviso);
    return;
  }

  for (const atividade of atividades) {
    containerEl.appendChild(criarDestaque(atividade));
  }
}

function renderizarPainelGeral(): void {
  renderizarContadores();
  renderizarPendentesPorDisciplina();
  renderizarListaDestaques(
    "painel-atrasos",
    painel.obterAtividadesEmAtraso(),
    "Nenhuma atividade em atraso."
  );
  renderizarListaDestaques(
    "painel-prazos",
    painel.obterProximosPrazosDaSemana(),
    "Nenhum prazo nos próximos 7 dias."
  );
  renderizarMuralFixados();
  atualizarBusca();
}

/**
 * Cartão de qualquer item do workspace: o texto vem de obterExibicaoFormatada(),
 * então a tela não precisa saber se é atividade, trabalho ou lembrete.
 */
function criarCartaoItem(item: ItemAcademico): HTMLElement {
  const workspace = painel.buscarWorkspacePorCodigo(item.getWorkspaceId());

  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "item-card destaque-item";

  const texto = document.createElement("strong");
  texto.textContent = item.obterExibicaoFormatada();

  const meta = document.createElement("small");
  meta.className = "destaque-meta";
  meta.textContent = workspace
    ? `${workspace.getCodigo()} — ${workspace.getNome()}`
    : item.getWorkspaceId();

  botao.append(texto, meta);
  if (workspace) {
    botao.addEventListener("click", () => abrirWorkspace(workspace));
  } else {
    botao.disabled = true;
  }
  return botao;
}

function renderizarListaItens(containerId: string, itens: ItemAcademico[], vazio: string): void {
  const containerEl = document.getElementById(containerId);
  if (!containerEl) return;

  containerEl.innerHTML = "";
  if (itens.length === 0) {
    const aviso = document.createElement("p");
    aviso.className = "vazio";
    aviso.textContent = vazio;
    containerEl.appendChild(aviso);
    return;
  }
  for (const item of itens) {
    containerEl.appendChild(criarCartaoItem(item));
  }
}

function renderizarMuralFixados(): void {
  renderizarListaItens("painel-fixados", painel.obterMuralLembretesFixados(), "Nenhum lembrete fixado.");
}

function atualizarBusca(): void {
  const termo = valorDe("campo-busca");
  const resultadoEl = document.getElementById("painel-busca");
  if (!resultadoEl) return;

  if (termo === "") {
    resultadoEl.innerHTML = "";
    return;
  }
  renderizarListaItens("painel-busca", painel.buscarGlobalPorTexto(termo), "Nenhum item encontrado.");
}

function configurarBusca(): void {
  document.getElementById("campo-busca")?.addEventListener("input", atualizarBusca);
}

function abrirWorkspace(workspace: Workspace): void {
  mostrarErroAcao("");
  const filtroEl = document.getElementById("filtro-workspace") as HTMLSelectElement | null;
  const ordenacaoEl = document.getElementById("ordenacao-workspace") as HTMLSelectElement | null;
  const buscaEl = document.getElementById("busca-workspace") as HTMLInputElement | null;
  if (filtroEl) filtroEl.value = "todos";
  if (ordenacaoEl) ordenacaoEl.value = "padrao";
  if (buscaEl) buscaEl.value = "";
  renderizarItensDoWorkspace(workspace);
  mostrarTela("workspace");
}

function renderizarWorkspaces(): void {
  const listaEl = document.getElementById("lista-workspaces");
  const itensContainerEl = document.getElementById("itens-container");
  if (!listaEl || !itensContainerEl) return;

  listaEl.innerHTML = "";
  const workspaces = painel.listarWorkspaces();

  for (const ws of workspaces) {
    const li = document.createElement("li");
    li.className = "workspace-item";

    const codigoEl = document.createElement("strong");
    codigoEl.textContent = ws.getCodigo();

    const professorEl = document.createElement("small");
    professorEl.textContent = ws.getProfessor();

    li.append(codigoEl, ` — ${ws.getNome()}`, document.createElement("br"), professorEl);
    li.addEventListener("click", () => abrirWorkspace(ws));
    listaEl.appendChild(li);
  }

  if (workspaces.length > 0) {
    renderizarItensDoWorkspace(workspaces[0]);
  }
}

function obterOuCriarElementoAcoesErro(itensContainerEl: HTMLElement): HTMLElement {
  let erroEl = document.getElementById("acoes-erro");
  if (!erroEl) {
    erroEl = document.createElement("p");
    erroEl.id = "acoes-erro";
    erroEl.className = "erro";
    erroEl.setAttribute("role", "alert");
    itensContainerEl.before(erroEl);
  }
  return erroEl;
}

function mostrarErroAcao(mensagem: string): void {
  const itensContainerEl = document.getElementById("itens-container");
  if (!itensContainerEl) return;
  const erroEl = obterOuCriarElementoAcoesErro(itensContainerEl);
  erroEl.textContent = mensagem;
}

function executarAcaoItem(workspace: Workspace, acao: () => void): void {
  try {
    acao();
    mostrarErroAcao("");
    salvarPainel(painel);
    renderizarItensDoWorkspace(workspace);
    renderizarPainelGeral();
  } catch (erro) {
    const { message } = erro as { message?: string };
    mostrarErroAcao(message ?? "Não foi possível executar a ação.");
  }
}

function criarBotaoAcao(rotulo: string, classeExtra: string, aoClicar: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = classeExtra ? `btn-acao ${classeExtra}` : "btn-acao";
  btn.textContent = rotulo;
  btn.addEventListener("click", aoClicar);
  return btn;
}

function criarCartaoItemWorkspace(item: ItemAcademico, workspace: Workspace): HTMLElement {
  const div = document.createElement("div");
  div.className = "item-card";

  const titulo = document.createElement("p");
  titulo.className = "item-card-titulo";
  titulo.textContent = item.obterExibicaoFormatada();
  div.appendChild(titulo);

  const atividade = item.comoAtividade();
  if (atividade) {
    const checklist = atividade.getChecklist();
    if (checklist.length > 0) {
      const listaChecklist = document.createElement("ul");
      listaChecklist.className = "item-sublista";
      checklist.forEach((passo, indice) => {
        const li = document.createElement("li");
        const texto = document.createElement("span");
        texto.className = passo.feita ? "subitem-feito" : "";
        texto.textContent = passo.descricao;

        const btnPasso = criarBotaoAcao(
          passo.feita ? "Desfazer passo" : "Marcar passo",
          "",
          () => executarAcaoItem(workspace, () => atividade.alternarItemChecklist(indice))
        );
        li.append(texto, btnPasso);
        listaChecklist.appendChild(li);
      });
      div.appendChild(listaChecklist);
    }

    if (atividade.estaPendente()) {
      const formChecklist = document.createElement("form");
      formChecklist.className = "form-etapa-inline";

      const inputPasso = document.createElement("input");
      inputPasso.type = "text";
      inputPasso.placeholder = "Novo passo do checklist";

      const btnAddPasso = document.createElement("button");
      btnAddPasso.type = "submit";
      btnAddPasso.className = "btn-acao";
      btnAddPasso.textContent = "Adicionar passo";

      formChecklist.append(inputPasso, btnAddPasso);
      formChecklist.addEventListener("submit", (e) => {
        e.preventDefault();
        executarAcaoItem(workspace, () => atividade.adicionarItemChecklist(inputPasso.value));
      });
      div.appendChild(formChecklist);
    }
  }

  const trabalho = item.comoTrabalhoEmGrupo();
  if (trabalho) {
    const etapas = trabalho.getEtapas();
    if (etapas.length > 0) {
      const listaEtapas = document.createElement("ul");
      listaEtapas.className = "item-sublista";
      etapas.forEach((etapa, indice) => {
        const li = document.createElement("li");
        const texto = document.createElement("span");
        texto.className = etapa.entregue ? "subitem-feito" : "";
        texto.textContent = `${etapa.titulo} (${etapa.responsavel})`;

        if (!etapa.entregue) {
          const btnEntregar = criarBotaoAcao("Entregar etapa", "", () =>
            executarAcaoItem(workspace, () => trabalho.marcarEtapaComoEntregue(indice))
          );
          li.append(texto, btnEntregar);
        } else {
          const entregue = document.createElement("small");
          entregue.textContent = "Entregue";
          li.append(texto, entregue);
        }
        listaEtapas.appendChild(li);
      });
      div.appendChild(listaEtapas);
    }

    if (!trabalho.isConcluida()) {
      const formEtapa = document.createElement("form");
      formEtapa.className = "form-etapa-inline";

      const inputTitulo = document.createElement("input");
      inputTitulo.type = "text";
      inputTitulo.placeholder = "Nova etapa";

      const inputResp = document.createElement("input");
      inputResp.type = "text";
      inputResp.placeholder = "Responsável";

      const btnAddEtapa = document.createElement("button");
      btnAddEtapa.type = "submit";
      btnAddEtapa.className = "btn-acao";
      btnAddEtapa.textContent = "Adicionar etapa";

      formEtapa.append(inputTitulo, inputResp, btnAddEtapa);
      formEtapa.addEventListener("submit", (e) => {
        e.preventDefault();
        executarAcaoItem(workspace, () => trabalho.adicionarEtapa(inputTitulo.value, inputResp.value));
      });
      div.appendChild(formEtapa);
    }
  }

  const acoes = document.createElement("div");
  acoes.className = "item-acoes";

  if (atividade && atividade.estaPendente()) {
    acoes.appendChild(
      criarBotaoAcao("Concluir", "btn-acao-primario", () =>
        executarAcaoItem(workspace, () => atividade.marcarComoConcluida())
      )
    );
  }

  const lembrete = item.comoLembrete();
  if (lembrete) {
    acoes.appendChild(
      criarBotaoAcao(lembrete.isFixado() ? "Desafixar" : "Fixar", "", () =>
        executarAcaoItem(workspace, () => lembrete.alternarFixacao())
      )
    );
    acoes.appendChild(
      criarBotaoAcao(lembrete.estaArquivado() ? "Desarquivar" : "Arquivar", "", () =>
        executarAcaoItem(workspace, () => lembrete.alternarArquivamento())
      )
    );
  }

  acoes.appendChild(
    criarBotaoAcao("Remover", "btn-acao-perigo", () => {
      if (!confirm("Deseja remover este item?")) return;
      executarAcaoItem(workspace, () => workspace.removerItem(item.getId()));
    })
  );

  div.appendChild(acoes);
  return div;
}

function renderizarItensArquivados(workspace: Workspace, itensContainerEl: HTMLElement): void {
  let secaoEl = document.getElementById("arquivados-container");
  if (!secaoEl) {
    secaoEl = document.createElement("section");
    secaoEl.id = "arquivados-container";
    secaoEl.className = "secao-arquivados";
    itensContainerEl.after(secaoEl);
  }

  secaoEl.innerHTML = "";
  const arquivados = workspace.listarItensArquivados();
  if (arquivados.length === 0) return;

  const titulo = document.createElement("h3");
  titulo.textContent = "Itens arquivados";
  secaoEl.appendChild(titulo);

  const lista = document.createElement("div");
  lista.className = "items-list";
  for (const item of arquivados) {
    lista.appendChild(criarCartaoItemWorkspace(item, workspace));
  }
  secaoEl.appendChild(lista);
}

function ehUrl(texto: string): boolean {
  return /^https?:\/\//i.test(texto);
}

/**
 * Mostra professor, sala/link e horário. Campos opcionais vazios não
 * aparecem, para não deixar rótulos soltos na tela.
 */
function renderizarDetalhesWorkspace(workspace: Workspace): void {
  const detalhesEl = document.getElementById("workspace-detalhes");
  if (!detalhesEl) return;

  detalhesEl.innerHTML = "";
  const campos: Array<[string, string | undefined]> = [
    ["Professor", workspace.getProfessor()],
    ["Sala/Link", workspace.getSalaOuLink()],
    ["Horário", workspace.getHorario()],
  ];

  for (const [rotulo, valor] of campos) {
    if (!valor) continue;

    const grupo = document.createElement("div");
    const termo = document.createElement("dt");
    termo.textContent = rotulo;
    const definicao = document.createElement("dd");

    if (ehUrl(valor)) {
      const link = document.createElement("a");
      link.href = valor;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = valor;
      definicao.appendChild(link);
    } else {
      definicao.textContent = valor;
    }

    grupo.append(termo, definicao);
    detalhesEl.appendChild(grupo);
  }
}

/**
 * Total e taxa vêm do domínio; lembretes não entram na conta.
 */
function renderizarMetricasWorkspace(workspace: Workspace): void {
  const metricasEl = document.getElementById("workspace-metricas");
  if (!metricasEl) return;

  metricasEl.textContent =
    `${workspace.obterTotalAtividades()} atividade(s) • ` +
    `${workspace.calcularTaxaConclusao()}% concluído`;
}

function renderizarItensDoWorkspace(workspace: Workspace): void {
  workspaceSelecionado = workspace;
  const itensContainerEl = document.getElementById("itens-container");
  if (!itensContainerEl) return;

  const tituloEl = document.getElementById("workspace-titulo");
  if (tituloEl) tituloEl.textContent = `${workspace.getCodigo()} — ${workspace.getNome()}`;
  renderizarDetalhesWorkspace(workspace);
  renderizarMetricasWorkspace(workspace);

  obterOuCriarElementoAcoesErro(itensContainerEl);
  itensContainerEl.innerHTML = "";
  const itens = obterItensFiltradosOuOrdenados(workspace);

  if (itens.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "vazio";
    vazio.textContent = valorDe("busca-workspace")
      ? "Nenhum item encontrado nesta disciplina."
      : "Nenhum item para este filtro.";
    itensContainerEl.appendChild(vazio);
  } else {
    for (const item of itens) {
      itensContainerEl.appendChild(criarCartaoItemWorkspace(item, workspace));
    }
  }

  renderizarItensArquivados(workspace, itensContainerEl);
}

function obterItensFiltradosOuOrdenados(workspace: Workspace): ItemAcademico[] {
  // Busca, filtro e ordenação não se combinam: escolher um limpa os outros
  const termo = valorDe("busca-workspace");
  if (termo) return workspace.buscarPorTexto(termo);

  const ordenacao = (valorDe("ordenacao-workspace") || "padrao") as OrdenacaoWorkspace;
  if (ordenacao === "prazo") return workspace.ordenarAtividadesPorPrazo();
  if (ordenacao === "cadastro") return workspace.ordenarPorDataCadastro();
  if (ordenacao === "origem") return workspace.ordenarAtividadesPorOrigem();
  if (ordenacao === "PROFESSOR" || ordenacao === "AUTOESTUDO") {
    return workspace.filtrarAtividadesPorOrigem(ordenacao);
  }

  const filtro = (valorDe("filtro-workspace") || "todos") as FiltroWorkspace;
  if (filtro === "pendentes") return workspace.listarItensPendentes();
  if (filtro === "concluidas") return workspace.listarItensConcluidos();
  if (filtro === "fixados") return workspace.listarLembretesFixados();
  return workspace.listarItensAtivos();
}

function configurarFiltrosWorkspace(): void {
  const filtroEl = document.getElementById("filtro-workspace") as HTMLSelectElement | null;
  const ordenacaoEl = document.getElementById("ordenacao-workspace") as HTMLSelectElement | null;
  const buscaEl = document.getElementById("busca-workspace") as HTMLInputElement | null;

  filtroEl?.addEventListener("change", () => {
    if (ordenacaoEl) ordenacaoEl.value = "padrao";
    if (buscaEl) buscaEl.value = "";
    if (workspaceSelecionado) renderizarItensDoWorkspace(workspaceSelecionado);
  });

  ordenacaoEl?.addEventListener("change", () => {
    if (filtroEl) filtroEl.value = "todos";
    if (buscaEl) buscaEl.value = "";
    if (workspaceSelecionado) renderizarItensDoWorkspace(workspaceSelecionado);
  });

  buscaEl?.addEventListener("input", () => {
    if (filtroEl) filtroEl.value = "todos";
    if (ordenacaoEl) ordenacaoEl.value = "padrao";
    if (workspaceSelecionado) renderizarItensDoWorkspace(workspaceSelecionado);
  });
}

function valorDe(id: string): string {
  const el = document.getElementById(id) as
    | HTMLInputElement
    | HTMLTextAreaElement
    | HTMLSelectElement
    | null;
  return el ? el.value.trim() : "";
}

function mostrarErro(mensagem: string, elementId: string = "form-erro"): void {
  const erroEl = document.getElementById(elementId);
  if (erroEl) erroEl.textContent = mensagem;
}

function tratarEnvioFormulario(evento: Event): void {
  evento.preventDefault();
  const form = evento.target as HTMLFormElement;
  const ws = workspaceSelecionado;
  if (!ws) {
    mostrarErro("Selecione um workspace antes de cadastrar.");
    return;
  }

  try {
    const dataTexto = valorDe("campo-data-limite");
    const id = `${ws.getCodigo().toLowerCase()}-${Date.now()}`;
    const titulo = valorDe("campo-titulo");
    const descricao = valorDe("campo-descricao");
    const dataLimite = new Date(`${dataTexto}T23:59:59`);
    const origem = valorDe("campo-origem") as OrigemAtividade;
    const ehGrupo = (document.getElementById("campo-grupo") as HTMLInputElement).checked;

    const atividade = ehGrupo
      ? new TrabalhoEmGrupo(
          id,
          titulo,
          descricao,
          ws.getCodigo(),
          dataLimite,
          valorDe("campo-colegas")
            .split(",")
            .map((nome) => nome.trim())
            .filter((nome) => nome.length > 0),
          valorDe("campo-papel"),
          [],
          origem
        )
      : new AtividadePratica(id, titulo, descricao, ws.getCodigo(), dataLimite, origem);

    ws.adicionarItem(atividade);
  } catch (erro) {
    const { message } = erro as { message?: string };
    mostrarErro(message ?? "Não foi possível cadastrar a atividade.");
    return;
  }

  form.reset();
  alternarCamposGrupo();
  mostrarErro("");
  salvarPainel(painel);
  renderizarItensDoWorkspace(ws);
  renderizarPainelGeral();
}

function alternarCamposGrupo(): void {
  const grupoEl = document.getElementById("campo-grupo") as HTMLInputElement | null;
  const camposEl = document.getElementById("campos-grupo");
  if (grupoEl && camposEl) camposEl.hidden = !grupoEl.checked;
}

function tratarEnvioLembrete(evento: Event): void {
  evento.preventDefault();
  const form = evento.target as HTMLFormElement;
  const ws = workspaceSelecionado;
  if (!ws) {
    mostrarErro("Selecione um workspace antes de cadastrar.", "form-lembrete-erro");
    return;
  }

  try {
    const id = `${ws.getCodigo().toLowerCase()}-${Date.now()}`;
    const titulo = valorDe("campo-lembrete-titulo");
    const descricao = valorDe("campo-lembrete-descricao");
    const etiqueta = valorDe("campo-lembrete-etiqueta");
    const dataAvisoTexto = valorDe("campo-lembrete-data-aviso");
    const dataAviso = dataAvisoTexto ? new Date(`${dataAvisoTexto}T23:59:59`) : undefined;
    const fixado = (document.getElementById("campo-lembrete-fixado") as HTMLInputElement).checked;

    const lembrete = new Lembrete(
      id,
      titulo,
      descricao,
      ws.getCodigo(),
      etiqueta,
      fixado,
      dataAviso
    );

    ws.adicionarItem(lembrete);
  } catch (erro) {
    const { message } = erro as { message?: string };
    mostrarErro(message ?? "Não foi possível cadastrar o lembrete.", "form-lembrete-erro");
    return;
  }

  form.reset();
  mostrarErro("", "form-lembrete-erro");
  salvarPainel(painel);
  renderizarItensDoWorkspace(ws);
  renderizarPainelGeral();
}

function configurarFormulario(): void {
  // O limite vem do domínio; o maxLength só evita digitar além dele
  for (const id of ["campo-descricao", "campo-lembrete-descricao"]) {
    const campo = document.getElementById(id) as HTMLTextAreaElement | null;
    if (campo) campo.maxLength = ItemAcademico.TAMANHO_MAXIMO_DESCRICAO;
  }
  for (const id of ["campo-titulo", "campo-lembrete-titulo"]) {
    const campo = document.getElementById(id) as HTMLInputElement | null;
    if (campo) campo.maxLength = ItemAcademico.TAMANHO_MAXIMO_TITULO;
  }
  document.getElementById("form-atividade")?.addEventListener("submit", tratarEnvioFormulario);
  document.getElementById("campo-grupo")?.addEventListener("change", alternarCamposGrupo);
  document.getElementById("form-lembrete")?.addEventListener("submit", tratarEnvioLembrete);
}

function configurarNavegacao(): void {
  for (const botao of document.querySelectorAll<HTMLButtonElement>(".nav-item")) {
    botao.addEventListener("click", () => mostrarTela(botao.dataset.tela as Tela));
  }
}

// Inicialização da aplicação
renderizarWorkspaces();
renderizarPainelGeral();
configurarFormulario();
configurarNavegacao();
configurarBusca();
configurarFiltrosWorkspace();
mostrarTela("painel");