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
 * objetos puros da Camada de Domínio e atualizar o DOM sem replicar regras de negócio.
 */
type Tela = "inicio" | "disciplinas" | "mural";
type FiltroWorkspace = "todos" | "pendentes" | "concluidas" | "fixados";
type OrdenacaoWorkspace = "padrao" | "prazo" | "cadastro" | "origem" | OrigemAtividade;
type TipoCriacao = "atividade" | "lembrete";
type Tema = "light" | "dark";

interface ExclusaoPendente {
  workspace: Workspace;
  item: ItemAcademico;
}

const CHAVE_TEMA = "academiaflow:tema";
const BREAKPOINT_MOBILE = 960;

const painel = iniciarPainel();

let telaAtual: Tela = "inicio";
let workspaceSelecionado: Workspace | undefined = painel.listarWorkspaces()[0];
let itemSelecionadoId: string | undefined;
let filtroAtual: FiltroWorkspace = "todos";
let ordenacaoAtual: OrdenacaoWorkspace = "padrao";
let buscaWorkspaceAtual = "";
let buscaGlobalAtual = "";
let detalheMobileAberto = false;
let scrollAntesDoDetalhe = 0;
let exclusaoPendente: ExclusaoPendente | undefined;
let ultimoFocoAntesModal: HTMLElement | null = null;
let timerToast: number | undefined;

function iniciarPainel(): PainelEstudante {
  const salvo = carregarPainelSalvo();
  if (salvo !== undefined) {
    return salvo;
  }
  return criarPainelAPartirDeDados(dadosIniciaisJson as DadosIniciais);
}

/* ==========================================================================
   ÍCONES SVG UNIFORMES (mesmo traço 1.9, zero emojis como ícone)
   ========================================================================== */
function criarSvgCheck(tamanho = 13): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", String(tamanho));
  svg.setAttribute("height", String(tamanho));
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M2.2 6.3L4.8 8.9L9.8 3.3");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path);
  return svg;
}

function criarSvgPin(tamanho = 16): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", String(tamanho));
  svg.setAttribute("height", String(tamanho));
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const p1 = document.createElementNS(ns, "path");
  p1.setAttribute("d", "M12 17v5");
  const p2 = document.createElementNS(ns, "path");
  p2.setAttribute(
    "d",
    "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1h1V3H7v2h1a1 1 0 0 1 1 1z"
  );
  svg.append(p1, p2);
  return svg;
}

/* ==========================================================================
   TEMA (Claro padrão + Escuro real em 3 camadas)
   ========================================================================== */
function aplicarTema(tema: Tema): void {
  document.documentElement.dataset.theme = tema;
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    // Ignora caso o navegador bloqueie o armazenamento
  }

  const escuro = tema === "dark";
  const btnDesktop = document.getElementById("btn-tema-desktop");
  if (btnDesktop) {
    btnDesktop.setAttribute("aria-pressed", String(escuro));
    const label = btnDesktop.querySelector(".theme-toggle-label");
    if (label) label.textContent = escuro ? "Claro" : "Escuro";
  }

  const btnMobile = document.getElementById("btn-tema-mobile");
  if (btnMobile) {
    btnMobile.setAttribute("aria-pressed", String(escuro));
    btnMobile.setAttribute("aria-label", escuro ? "Ativar tema claro" : "Ativar tema escuro");
  }
}

function iniciarTema(): void {
  let temaInicial: Tema = "light";
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA);
    if (salvo === "dark" || salvo === "light") {
      temaInicial = salvo;
    }
  } catch {
    temaInicial = "light";
  }
  aplicarTema(temaInicial);

  const alternar = (): void => {
    const atual = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    aplicarTema(atual === "dark" ? "light" : "dark");
  };

  document.getElementById("btn-tema-desktop")?.addEventListener("click", alternar);
  document.getElementById("btn-tema-mobile")?.addEventListener("click", alternar);
}

/* ==========================================================================
   URL COMO ESTADO (preserva tela, disciplina, item, filtro, ordem e busca)
   ========================================================================== */
function sincronizarUrl(): void {
  const params = new URLSearchParams();
  if (telaAtual !== "inicio") params.set("tela", telaAtual);
  if (telaAtual === "disciplinas") {
    if (workspaceSelecionado) {
      params.set("disciplina", workspaceSelecionado.getCodigo());
    }
    if (itemSelecionadoId) {
      params.set("item", itemSelecionadoId);
    }
    if (filtroAtual !== "todos") params.set("filtro", filtroAtual);
    if (ordenacaoAtual !== "padrao") params.set("ordem", ordenacaoAtual);
    if (buscaWorkspaceAtual) params.set("busca", buscaWorkspaceAtual);
  }

  const qs = params.toString();
  const novaUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  window.history.replaceState(null, "", novaUrl);
}

function restaurarEstadoDaUrl(): void {
  const params = new URLSearchParams(window.location.search);
  const tela = params.get("tela");
  if (tela === "inicio" || tela === "disciplinas" || tela === "mural") {
    telaAtual = tela;
  }

  const codDisc = params.get("disciplina");
  if (codDisc) {
    const encontrado = painel.buscarWorkspacePorCodigo(codDisc);
    if (encontrado) workspaceSelecionado = encontrado;
  }

  const filtro = params.get("filtro");
  if (filtro === "todos" || filtro === "pendentes" || filtro === "concluidas" || filtro === "fixados") {
    filtroAtual = filtro;
  }

  const ordem = params.get("ordem");
  if (
    ordem === "padrao" ||
    ordem === "prazo" ||
    ordem === "cadastro" ||
    ordem === "origem" ||
    ordem === "PROFESSOR" ||
    ordem === "AUTOESTUDO"
  ) {
    ordenacaoAtual = ordem;
  }

  const busca = params.get("busca");
  if (busca) {
    buscaWorkspaceAtual = busca;
  }

  const itemId = params.get("item");
  if (itemId && workspaceSelecionado?.buscarItemPorId(itemId)) {
    itemSelecionadoId = itemId;
  }
}

/* ==========================================================================
   TOAST COM UNDO ASSIMÉTRICO E ALERTA DE ERRO GLOBAL
   ========================================================================== */
function exibirToast(
  mensagem: string,
  aoDesfazer?: () => void,
  tipo: "padrao" | "erro" = "padrao"
): void {
  const slot = document.getElementById("toast-slot");
  if (!slot) return;

  if (timerToast !== undefined) {
    window.clearTimeout(timerToast);
  }
  slot.innerHTML = "";

  const toast = document.createElement("div");
  toast.className = tipo === "erro" ? "toast toast-erro" : "toast";
  if (tipo === "erro") {
    toast.setAttribute("role", "alert");
  }

  const texto = document.createElement("span");
  texto.textContent = mensagem;
  toast.appendChild(texto);

  if (aoDesfazer) {
    const btnUndo = document.createElement("button");
    btnUndo.type = "button";
    btnUndo.className = "toast-undo-btn";
    btnUndo.textContent = "Desfazer";
    btnUndo.addEventListener("click", () => {
      if (timerToast !== undefined) window.clearTimeout(timerToast);
      slot.innerHTML = "";
      aoDesfazer();
    });
    toast.appendChild(btnUndo);
  }

  slot.appendChild(toast);

  const duracao = tipo === "erro" ? 5200 : aoDesfazer ? 6000 : 3800;
  timerToast = window.setTimeout(() => {
    toast.classList.add("saindo");
    window.setTimeout(() => {
      if (toast.parentElement === slot) slot.innerHTML = "";
    }, 150);
  }, duracao);
}

/* ==========================================================================
   FORMATAÇÃO & HELPERS
   ========================================================================== */
function formatarDataCurta(data: Date): string {
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function formatarDataCabecalho(data: Date): string {
  const texto = data.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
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

function ehUrl(texto: string): boolean {
  return /^https?:\/\//i.test(texto);
}

function rotuloOrigem(origem: OrigemAtividade): string {
  return origem === "PROFESSOR" ? "Professor" : "Autoestudo";
}

function ehViewportMobile(): boolean {
  return window.innerWidth < BREAKPOINT_MOBILE;
}

function criarBarraProgresso(percentual: number): HTMLElement {
  const track = document.createElement("div");
  track.className = "progress-track";

  const fill = document.createElement("div");
  fill.className = "progress-fill";
  const escala = Math.max(0, Math.min(100, percentual)) / 100;
  fill.style.transform = `scaleX(${escala})`;

  track.appendChild(fill);
  return track;
}

function criarEstadoVazio(titulo: string, descricao: string, rotuloCta?: string, aoClicar?: () => void): HTMLElement {
  const box = document.createElement("div");
  box.className = "empty-state";

  const h = document.createElement("p");
  h.className = "empty-state-title";
  h.textContent = titulo;

  const p = document.createElement("p");
  p.className = "empty-state-desc";
  p.textContent = descricao;

  box.append(h, p);

  if (rotuloCta && aoClicar) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-tonal btn-sm";
    btn.textContent = rotuloCta;
    btn.addEventListener("click", aoClicar);
    box.appendChild(btn);
  }

  return box;
}

function dispararShake(el: HTMLElement | null): void {
  if (!el) return;
  el.classList.remove("ui-shake");
  void el.offsetWidth;
  el.classList.add("ui-shake");
}

/* ==========================================================================
   NAVEGAÇÃO ENTRE OS 3 DESTINOS
   ========================================================================== */
function mostrarTela(tela: Tela, rolarTopo = true): void {
  telaAtual = tela;
  if (tela !== "disciplinas") {
    detalheMobileAberto = false;
  } else if (!ehViewportMobile() && !itemSelecionadoId) {
    renderizarTelaDisciplina();
  }

  for (const nome of ["inicio", "disciplinas", "mural"] as Tela[]) {
    const secaoEl = document.getElementById(`tela-${nome}`);
    if (secaoEl) secaoEl.hidden = nome !== tela;
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>(".nav-dest, .mobile-nav-btn")) {
    const destino = btn.dataset.tela as Tela | undefined;
    if (destino === tela) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  }

  atualizarEstadoDetalheMobile();
  renderizarNavegacaoDisciplinas();
  sincronizarUrl();

  if (rolarTopo) {
    window.scrollTo({ top: 0 });
  }
}

function atualizarEstadoDetalheMobile(): void {
  const masterDetail = document.getElementById("disciplinas-master-detail");
  if (!masterDetail) return;
  masterDetail.classList.toggle("mobile-detail-open", detalheMobileAberto && ehViewportMobile());
}

function abrirWorkspace(
  workspace: Workspace,
  opcoes?: { itemId?: string; filtro?: FiltroWorkspace; abrirDetalheNoMobile?: boolean }
): void {
  workspaceSelecionado = workspace;
  mostrarErroAcao("");

  filtroAtual = opcoes?.filtro ?? "todos";
  ordenacaoAtual = "padrao";
  buscaWorkspaceAtual = "";

  itemSelecionadoId = opcoes?.itemId;
  detalheMobileAberto = Boolean(opcoes?.abrirDetalheNoMobile && opcoes?.itemId && ehViewportMobile());

  sincronizarControlesWorkspaceNoDom();
  renderizarTelaDisciplina();
  mostrarTela("disciplinas", !detalheMobileAberto);
}

function selecionarItemNoWorkspace(item: ItemAcademico): void {
  const ws = painel.buscarWorkspacePorCodigo(item.getWorkspaceId());
  if (!ws) return;

  mostrarErroAcao("");

  if (ehViewportMobile()) {
    scrollAntesDoDetalhe = window.scrollY;
  }

  if (workspaceSelecionado?.getCodigo() !== ws.getCodigo() || telaAtual !== "disciplinas") {
    abrirWorkspace(ws, { itemId: item.getId(), abrirDetalheNoMobile: true });
    return;
  }

  itemSelecionadoId = item.getId();
  if (ehViewportMobile()) {
    detalheMobileAberto = true;
    atualizarEstadoDetalheMobile();
    window.scrollTo({ top: 0 });
  }
  renderizarTelaDisciplina();
  sincronizarUrl();
}

function voltarParaListaMobile(): void {
  detalheMobileAberto = false;
  atualizarEstadoDetalheMobile();
  window.scrollTo({ top: scrollAntesDoDetalhe });
}

/* ==========================================================================
   NAVEGAÇÃO LATERAL & STRIP MOBILE DE DISCIPLINAS
   ========================================================================== */
function renderizarNavegacaoDisciplinas(): void {
  const listaDesktop = document.getElementById("lista-workspaces");
  const stripMobile = document.getElementById("mobile-disc-strip");
  const workspaces = painel.listarWorkspaces();

  const countInicio = document.getElementById("nav-count-inicio");
  if (countInicio) countInicio.textContent = String(painel.contarAtividadesPendentes());

  const countMural = document.getElementById("nav-count-mural");
  if (countMural) countMural.textContent = String(painel.obterMuralLembretesFixados().length);

  if (listaDesktop) {
    listaDesktop.innerHTML = "";
    for (const ws of workspaces) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      const ativa = telaAtual === "disciplinas" && workspaceSelecionado?.getCodigo() === ws.getCodigo();
      btn.className = ativa ? "workspace-nav-btn ativo" : "workspace-nav-btn";

      const meta = document.createElement("span");
      meta.className = "workspace-nav-meta";

      const cod = document.createElement("span");
      cod.className = "workspace-nav-code";
      cod.textContent = ws.getCodigo();

      const nome = document.createElement("span");
      nome.className = "workspace-nav-name";
      nome.textContent = ws.getNome();

      meta.append(cod, nome);

      const pend = document.createElement("span");
      pend.className = "workspace-nav-pending";
      pend.textContent = String(ws.contarAtividadesPendentes());
      pend.title = `${ws.contarAtividadesPendentes()} pendente(s)`;

      btn.append(meta, pend);
      btn.addEventListener("click", () => abrirWorkspace(ws));
      li.appendChild(btn);
      listaDesktop.appendChild(li);
    }
  }

  if (stripMobile) {
    stripMobile.innerHTML = "";
    for (const ws of workspaces) {
      const btn = document.createElement("button");
      btn.type = "button";
      const ativa = workspaceSelecionado?.getCodigo() === ws.getCodigo();
      btn.className = ativa ? "mobile-disc-chip ativo" : "mobile-disc-chip";

      const cod = document.createElement("span");
      cod.className = "code-token";
      cod.textContent = ws.getCodigo();

      const qtd = document.createElement("span");
      qtd.className = "tabular";
      qtd.textContent = `· ${ws.contarAtividadesPendentes()}`;

      btn.append(cod, qtd);
      btn.addEventListener("click", () => abrirWorkspace(ws));
      stripMobile.appendChild(btn);
    }
  }
}

/* ==========================================================================
   LINHA REUTILIZÁVEL DE ITEM (Nível 1 — Limpa, Polimórfica, Sem Pílulas)
   ========================================================================== */
function criarLinhaItem(
  item: ItemAcademico,
  workspace: Workspace,
  opcoes?: { mostrarDisciplina?: boolean; selecionado?: boolean }
): HTMLElement {
  const row = document.createElement("div");
  row.className = opcoes?.selecionado ? "task-row selecionado" : "task-row";

  const atividade = item.comoAtividade();
  const trabalho = item.comoTrabalhoEmGrupo();
  const lembrete = item.comoLembrete();

  if (atividade) {
    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "task-check-btn";
    checkBtn.setAttribute("role", "checkbox");
    checkBtn.setAttribute("aria-checked", String(atividade.isConcluida()));
    checkBtn.setAttribute(
      "aria-label",
      atividade.isConcluida()
        ? `${atividade.getTitulo()} concluída`
        : `Marcar ${atividade.getTitulo()} como concluída`
    );
    checkBtn.disabled = atividade.isConcluida();
    checkBtn.appendChild(criarSvgCheck(13));
    if (!atividade.isConcluida()) {
      checkBtn.addEventListener("click", () => {
        executarAcaoItem(
          workspace,
          () => atividade.marcarComoConcluida(),
          "Atividade marcada como concluída."
        );
      });
    }
    row.appendChild(checkBtn);
  } else if (lembrete) {
    const pinWrap = document.createElement("span");
    pinWrap.className = lembrete.isFixado() ? "task-pin-indicator fixado" : "task-pin-indicator";
    pinWrap.title = lembrete.isFixado() ? "Lembrete fixado" : "Lembrete";
    pinWrap.appendChild(criarSvgPin(16));
    row.appendChild(pinWrap);
  }

  const mainBtn = document.createElement("button");
  mainBtn.type = "button";
  mainBtn.className = "task-row-main";
  mainBtn.addEventListener("click", () => selecionarItemNoWorkspace(item));

  const top = document.createElement("div");
  top.className = "task-row-top";

  const title = document.createElement("span");
  title.className = atividade?.isConcluida() ? "task-row-title concluida" : "task-row-title";
  title.textContent = item.getTitulo();
  top.appendChild(title);

  if (atividade) {
    const dateEl = document.createElement("span");
    dateEl.className = atividade.verificarSeAtrasada() ? "task-row-date atrasada" : "task-row-date";
    dateEl.textContent = atividade.isConcluida()
      ? "Concluída"
      : formatarDataCurta(atividade.getDataLimite());
    top.appendChild(dateEl);
  } else if (lembrete) {
    const aviso = lembrete.getDataAviso();
    if (aviso) {
      const dateEl = document.createElement("span");
      dateEl.className = "task-row-date";
      dateEl.textContent = formatarDataCurta(aviso);
      top.appendChild(dateEl);
    }
  }

  const meta = document.createElement("div");
  meta.className = "task-row-meta";

  const partes: Array<{ texto: string; classe?: string }> = [];
  if (opcoes?.mostrarDisciplina) {
    partes.push({ texto: workspace.getCodigo(), classe: "code-token" });
  }
  partes.push({ texto: item.obterCategoria() });

  if (atividade) {
    partes.push({ texto: rotuloOrigem(atividade.getOrigem()) });
    if (trabalho) {
      const etapas = trabalho.getEtapas();
      const entregues = etapas.filter((e) => e.entregue).length;
      partes.push({
        texto: `${entregues}/${etapas.length} etapas (${trabalho.calcularProgressoPercentual()}%)`,
        classe: "meta-progress",
      });
    }
    if (!atividade.isConcluida()) {
      partes.push({
        texto: descreverPrazo(atividade),
        classe: atividade.verificarSeAtrasada() ? "meta-overdue" : undefined,
      });
    }
  } else if (lembrete) {
    partes.push({ texto: lembrete.getEtiqueta() });
    if (lembrete.estaArquivado()) {
      partes.push({ texto: "Arquivado" });
    } else if (lembrete.isFixado()) {
      partes.push({ texto: "Fixado no mural", classe: "meta-progress" });
    }
  }

  partes.forEach((parte, indice) => {
    if (indice > 0) {
      const sep = document.createElement("span");
      sep.className = "meta-sep";
      sep.textContent = "·";
      meta.appendChild(sep);
    }
    const span = document.createElement("span");
    if (parte.classe) span.className = parte.classe;
    span.textContent = parte.texto;
    meta.appendChild(span);
  });

  mainBtn.append(top, meta);
  row.appendChild(mainBtn);
  return row;
}

/* ==========================================================================
   DESTINO 1 — INÍCIO (PAINEL GERAL ENXUTO)
   ========================================================================== */
function criarTileContador(
  rotulo: string,
  valor: number,
  estilo: "padrao" | "alerta" | "destaque"
): HTMLElement {
  const tile = document.createElement("div");
  tile.className = estilo === "destaque" ? "kpi-tile kpi-tile-accent" : "kpi-tile";

  const lbl = document.createElement("span");
  lbl.className = "kpi-label";
  lbl.textContent = rotulo;

  const num = document.createElement("strong");
  num.className = estilo === "alerta" && valor > 0 ? "kpi-value kpi-value-danger" : "kpi-value";
  num.textContent = String(valor);

  tile.append(lbl, num);
  return tile;
}

function renderizarPainelGeral(): void {
  const dataEl = document.getElementById("inicio-data-hoje");
  if (dataEl) dataEl.textContent = formatarDataCabecalho(new Date());

  const contadoresEl = document.getElementById("painel-contadores");
  if (contadoresEl) {
    contadoresEl.innerHTML = "";
    contadoresEl.append(
      criarTileContador("Pendentes", painel.contarAtividadesPendentes(), "padrao"),
      criarTileContador("Em atraso", painel.contarAtividadesEmAtraso(), "alerta"),
      criarTileContador("Concluídas", painel.contarAtividadesConcluidas(), "destaque"),
      criarTileContador("Na semana", painel.contarConcluidasNosUltimosDias(7), "padrao"),
      criarTileContador("No mês", painel.contarConcluidasNoMesAtual(), "padrao")
    );
  }

  // Em atraso
  const atrasos = painel.obterAtividadesEmAtraso();
  const blocoAtrasos = document.getElementById("bloco-atrasos");
  const tituloAtrasosTexto = document.getElementById("titulo-atrasos-texto");
  const containerAtrasos = document.getElementById("painel-atrasos");
  if (tituloAtrasosTexto) {
    tituloAtrasosTexto.textContent = `Em atraso (${atrasos.length})`;
  }
  if (blocoAtrasos && containerAtrasos) {
    containerAtrasos.innerHTML = "";
    if (atrasos.length === 0) {
      blocoAtrasos.classList.remove("m3-group-error");
      containerAtrasos.appendChild(
        criarEstadoVazio(
          "Nenhuma entrega em atraso",
          "Você está em dia com todas as atividades cadastradas."
        )
      );
    } else {
      blocoAtrasos.classList.add("m3-group-error");
      for (const atividade of atrasos) {
        const ws = painel.buscarWorkspacePorCodigo(atividade.getWorkspaceId());
        if (ws) {
          containerAtrasos.appendChild(criarLinhaItem(atividade, ws, { mostrarDisciplina: true }));
        }
      }
    }
  }

  // Próximos prazos (7 dias)
  const prazos = painel.obterProximosPrazosDaSemana();
  const containerPrazos = document.getElementById("painel-prazos");
  if (containerPrazos) {
    containerPrazos.innerHTML = "";
    if (prazos.length === 0) {
      containerPrazos.appendChild(
        criarEstadoVazio(
          "Nenhum prazo nos próximos 7 dias",
          "Aproveite para adiantar tarefas ou registrar novas entregas.",
          "+ Nova atividade",
          () => abrirModalCriacao("atividade")
        )
      );
    } else {
      for (const atividade of prazos) {
        const ws = painel.buscarWorkspacePorCodigo(atividade.getWorkspaceId());
        if (ws) {
          containerPrazos.appendChild(criarLinhaItem(atividade, ws, { mostrarDisciplina: true }));
        }
      }
    }
  }

  // Lembretes fixados (visão compacta no Início conforme Seção 3.4)
  const fixadosInicio = painel.obterMuralLembretesFixados();
  const tituloFixadosInicio = document.getElementById("titulo-inicio-fixados-texto");
  const containerFixadosInicio = document.getElementById("painel-inicio-fixados");
  if (tituloFixadosInicio) {
    tituloFixadosInicio.textContent = `Lembretes fixados (${fixadosInicio.length})`;
  }
  if (containerFixadosInicio) {
    containerFixadosInicio.innerHTML = "";
    if (fixadosInicio.length === 0) {
      containerFixadosInicio.appendChild(
        criarEstadoVazio(
          "Nenhum lembrete fixado",
          "Fixe avisos importantes para mantê-los em destaque no Painel Geral.",
          "+ Novo lembrete",
          () => abrirModalCriacao("lembrete")
        )
      );
    } else {
      for (const lembrete of fixadosInicio) {
        const ws = painel.buscarWorkspacePorCodigo(lembrete.getWorkspaceId());
        if (ws) {
          containerFixadosInicio.appendChild(
            criarLinhaItem(lembrete, ws, { mostrarDisciplina: true })
          );
        }
      }
    }
  }

  // Andamento por disciplina
  const containerDisc = document.getElementById("painel-pendentes-disciplina");
  if (containerDisc) {
    containerDisc.innerHTML = "";
    for (const ws of painel.listarWorkspaces()) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "disc-summary-row";

      const top = document.createElement("div");
      top.className = "disc-summary-top";

      const title = document.createElement("span");
      title.className = "disc-summary-title";
      const cod = document.createElement("span");
      cod.className = "code-token";
      cod.textContent = ws.getCodigo();
      title.append(cod, ws.getNome());

      const taxa = ws.calcularTaxaConclusao();
      const stats = document.createElement("span");
      stats.className = "disc-summary-stats";
      stats.textContent = `${ws.contarAtividadesPendentes()} pend. · ${ws.obterTotalAtividades()} ativ. · ${taxa}%`;

      top.append(title, stats);
      btn.append(top, criarBarraProgresso(taxa));
      btn.addEventListener("click", () => abrirWorkspace(ws));
      containerDisc.appendChild(btn);
    }
  }
}

/* ==========================================================================
   DESTINO 2 — DISCIPLINAS (Master-Detail + Divulgação Progressiva)
   ========================================================================== */
function mostrarErroAcao(mensagem: string): void {
  for (const id of ["acoes-erro", "detalhe-acoes-erro"]) {
    const erroEl = document.getElementById(id);
    if (!erroEl) continue;
    erroEl.textContent = mensagem;
    if (mensagem) dispararShake(erroEl);
  }
  if (mensagem) {
    exibirToast(mensagem, undefined, "erro");
  }
}

function executarAcaoItem(
  workspace: Workspace,
  acao: () => void,
  mensagemToast?: string,
  aoDesfazer?: () => void
): void {
  try {
    acao();
    mostrarErroAcao("");
    salvarPainel(painel);
    atualizarTudo();
    if (mensagemToast) {
      exibirToast(mensagemToast, aoDesfazer);
    }
  } catch (erro) {
    const { message } = erro as { message?: string };
    mostrarErroAcao(message ?? "Não foi possível executar a ação.");
  }
}

function obterItensFiltradosOuOrdenados(workspace: Workspace): ItemAcademico[] {
  if (buscaWorkspaceAtual) return workspace.buscarPorTexto(buscaWorkspaceAtual);

  if (ordenacaoAtual === "prazo") return workspace.ordenarAtividadesPorPrazo();
  if (ordenacaoAtual === "cadastro") return workspace.ordenarPorDataCadastro();
  if (ordenacaoAtual === "origem") return workspace.ordenarAtividadesPorOrigem();
  if (ordenacaoAtual === "PROFESSOR" || ordenacaoAtual === "AUTOESTUDO") {
    return workspace.filtrarAtividadesPorOrigem(ordenacaoAtual);
  }

  if (filtroAtual === "pendentes") return workspace.listarItensPendentes();
  if (filtroAtual === "concluidas") return workspace.listarItensConcluidos();
  if (filtroAtual === "fixados") return workspace.listarLembretesFixados();
  return workspace.listarItensAtivos();
}

function sincronizarControlesWorkspaceNoDom(): void {
  for (const btn of document.querySelectorAll<HTMLButtonElement>("#filtro-segmented [data-filtro]")) {
    btn.setAttribute("aria-selected", String(btn.dataset.filtro === filtroAtual));
  }
  const ordemEl = document.getElementById("ordenacao-workspace") as HTMLSelectElement | null;
  if (ordemEl) ordemEl.value = ordenacaoAtual;

  const buscaEl = document.getElementById("busca-workspace") as HTMLInputElement | null;
  if (buscaEl && buscaEl.value.trim() !== buscaWorkspaceAtual) {
    buscaEl.value = buscaWorkspaceAtual;
  }
}

function renderizarDetalhesCabecalhoWorkspace(workspace: Workspace): void {
  const codigoEl = document.getElementById("workspace-codigo");
  if (codigoEl) codigoEl.textContent = workspace.getCodigo();

  const tituloEl = document.getElementById("workspace-titulo");
  if (tituloEl) tituloEl.textContent = workspace.getNome();

  const detalhesEl = document.getElementById("workspace-detalhes");
  if (detalhesEl) {
    detalhesEl.innerHTML = "";
    const campos: Array<[string, string | undefined]> = [
      ["Professor", workspace.getProfessor()],
      ["Sala/Link", workspace.getSalaOuLink()],
      ["Horário", workspace.getHorario()],
    ];

    for (const [rotulo, valor] of campos) {
      if (!valor) continue;
      const grupo = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = rotulo;
      const dd = document.createElement("dd");

      if (ehUrl(valor)) {
        const a = document.createElement("a");
        a.href = valor;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = valor;
        dd.appendChild(a);
      } else {
        dd.textContent = valor;
      }

      grupo.append(dt, dd);
      detalhesEl.appendChild(grupo);
    }
  }

  const metricasEl = document.getElementById("workspace-metricas");
  if (metricasEl) {
    metricasEl.innerHTML = "";
    const taxa = workspace.calcularTaxaConclusao();
    const texto = document.createElement("span");
    texto.className = "tabular";
    texto.textContent = `${workspace.obterTotalAtividades()} atividade(s) · ${taxa}% concluído`;
    metricasEl.append(texto, criarBarraProgresso(taxa));
  }
}

function renderizarPainelDetalhe(workspace: Workspace, item: ItemAcademico | undefined): void {
  const container = document.getElementById("detalhe-item-container");
  if (!container) return;

  container.innerHTML = "";
  if (!item) {
    const empty = document.createElement("div");
    empty.className = "detail-empty";
    empty.appendChild(
      criarEstadoVazio(
        "Selecione um item",
        "Clique em qualquer atividade, trabalho ou lembrete da lista para ver detalhes, checklist e etapas."
      )
    );
    container.appendChild(empty);
    return;
  }

  const atividade = item.comoAtividade();
  const trabalho = item.comoTrabalhoEmGrupo();
  const lembrete = item.comoLembrete();

  const wrap = document.createElement("div");
  wrap.className = "detail-content";

  // Cabeçalho do item
  const header = document.createElement("div");
  header.className = "detail-header";

  const metaRow = document.createElement("div");
  metaRow.className = "detail-meta-row";

  const metaLeft = document.createElement("span");
  metaLeft.textContent = atividade
    ? `${item.obterCategoria()} · ${rotuloOrigem(atividade.getOrigem())}`
    : lembrete
      ? `${item.obterCategoria()} · ${lembrete.getEtiqueta()}`
      : item.obterCategoria();

  const metaRight = document.createElement("span");
  metaRight.className = "tabular";
  if (atividade) {
    metaRight.textContent = atividade.isConcluida()
      ? atividade.getDataConclusao()
        ? `Concluída em ${formatarDataCurta(atividade.getDataConclusao() as Date)}`
        : "Concluída"
      : `Prazo: ${formatarDataCurta(atividade.getDataLimite())} (${descreverPrazo(atividade)})`;
    if (atividade.verificarSeAtrasada()) {
      metaRight.classList.add("meta-overdue");
    }
  } else if (lembrete) {
    const aviso = lembrete.getDataAviso();
    metaRight.textContent = aviso ? `Aviso: ${formatarDataCurta(aviso)}` : "Sem data de aviso";
  }

  metaRow.append(metaLeft, metaRight);

  const title = document.createElement("h2");
  title.className = atividade?.isConcluida() ? "detail-title concluida" : "detail-title";
  title.textContent = item.getTitulo();

  header.append(metaRow, title);

  const descricao = item.getDescricao();
  if (descricao) {
    const descEl = document.createElement("p");
    descEl.className = "detail-desc prose-limit";
    descEl.textContent = descricao;
    header.appendChild(descEl);
  }

  if (atividade?.getLinkEntrega()) {
    const linkTexto = atividade.getLinkEntrega() as string;
    const linkP = document.createElement("p");
    linkP.className = "detail-desc";
    linkP.append("Entrega: ");
    if (ehUrl(linkTexto)) {
      const a = document.createElement("a");
      a.href = linkTexto;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = linkTexto;
      linkP.appendChild(a);
    } else {
      linkP.append(linkTexto);
    }
    header.appendChild(linkP);
  }

  // Resumo polimórfico vindo diretamente da hierarquia de domínio
  const polySummary = document.createElement("p");
  polySummary.className = "detail-polymorphic-summary";
  polySummary.textContent = item.obterExibicaoFormatada();
  header.appendChild(polySummary);

  wrap.appendChild(header);

  // Linha de ações: primária à esquerda, destrutiva isolada à direita
  const actionsRow = document.createElement("div");
  actionsRow.className = "detail-actions-row";

  const actionsMain = document.createElement("div");
  actionsMain.className = "detail-actions-main";

  if (atividade && atividade.estaPendente()) {
    const btnConcluir = document.createElement("button");
    btnConcluir.type = "button";
    btnConcluir.className = "btn btn-primary btn-sm";
    btnConcluir.textContent = "Marcar como concluída";
    btnConcluir.addEventListener("click", () => {
      executarAcaoItem(
        workspace,
        () => atividade.marcarComoConcluida(),
        "Atividade marcada como concluída."
      );
    });
    actionsMain.appendChild(btnConcluir);
  }

  if (lembrete) {
    const btnFixar = document.createElement("button");
    btnFixar.type = "button";
    btnFixar.className = lembrete.isFixado() ? "btn btn-tonal btn-sm" : "btn btn-tertiary btn-sm";
    btnFixar.textContent = lembrete.isFixado() ? "Desafixar" : "Fixar no mural";
    btnFixar.addEventListener("click", () => {
      const estavaFixado = lembrete.isFixado();
      executarAcaoItem(
        workspace,
        () => lembrete.alternarFixacao(),
        estavaFixado ? "Lembrete removido do mural." : "Lembrete fixado no mural.",
        () => executarAcaoItem(workspace, () => lembrete.alternarFixacao())
      );
    });

    const btnArquivar = document.createElement("button");
    btnArquivar.type = "button";
    btnArquivar.className = "btn btn-tonal btn-sm";
    btnArquivar.textContent = lembrete.estaArquivado() ? "Desarquivar" : "Arquivar";
    btnArquivar.addEventListener("click", () => {
      const estavaArquivado = lembrete.estaArquivado();
      executarAcaoItem(
        workspace,
        () => lembrete.alternarArquivamento(),
        estavaArquivado ? "Lembrete restaurado para ativos." : "Lembrete arquivado.",
        () => executarAcaoItem(workspace, () => lembrete.alternarArquivamento())
      );
    });

    actionsMain.append(btnFixar, btnArquivar);
  }

  const btnExcluir = document.createElement("button");
  btnExcluir.type = "button";
  btnExcluir.className = "btn btn-danger-text btn-sm";
  btnExcluir.textContent = "Excluir";
  btnExcluir.addEventListener("click", () => abrirModalConfirmacaoExclusao(workspace, item));

  actionsRow.append(actionsMain, btnExcluir);
  wrap.appendChild(actionsRow);

  // Seção de Trabalho em Grupo (equipe, etapas e progresso)
  if (trabalho) {
    const secGrupo = document.createElement("section");
    secGrupo.className = "detail-section";

    const head = document.createElement("div");
    head.className = "detail-section-head";
    const hTitle = document.createElement("span");
    hTitle.textContent = "Etapas da equipe";
    const etapas = trabalho.getEtapas();
    const entregues = etapas.filter((e) => e.entregue).length;
    const pct = trabalho.calcularProgressoPercentual();
    const hStat = document.createElement("span");
    hStat.className = "meta-progress";
    hStat.textContent = `${entregues}/${etapas.length} · ${pct}%`;
    head.append(hTitle, hStat);

    const teamMeta = document.createElement("div");
    teamMeta.className = "detail-team-meta";
    const equipeLinha = document.createElement("span");
    equipeLinha.textContent = `Equipe: ${trabalho.getColegasDeEquipe().join(", ")}`;
    const papelLinha = document.createElement("span");
    papelLinha.textContent = `Seu papel: ${trabalho.getPapelDoAluno()}`;
    teamMeta.append(equipeLinha, papelLinha);

    secGrupo.append(head, criarBarraProgresso(pct), teamMeta);

    if (etapas.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "subitem-list";
      etapas.forEach((etapa, indice) => {
        const li = document.createElement("li");
        li.className = "subitem-row";

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "subitem-toggle";
        toggleBtn.disabled = etapa.entregue;

        const box = document.createElement("span");
        box.className = etapa.entregue ? "subitem-box feito" : "subitem-box";
        box.appendChild(criarSvgCheck(11));

        const txt = document.createElement("span");
        txt.className = etapa.entregue ? "subitem-text feito" : "subitem-text";
        txt.textContent = etapa.titulo;

        toggleBtn.append(box, txt);
        if (!etapa.entregue) {
          toggleBtn.addEventListener("click", () => {
            executarAcaoItem(
              workspace,
              () => trabalho.marcarEtapaComoEntregue(indice),
              "Etapa marcada como entregue."
            );
          });
        }

        const owner = document.createElement("span");
        owner.className = "subitem-owner";
        owner.textContent = etapa.responsavel;

        li.append(toggleBtn, owner);
        ul.appendChild(li);
      });
      secGrupo.appendChild(ul);
    }

    if (!trabalho.isConcluida()) {
      const formEtapa = document.createElement("form");
      formEtapa.className = "inline-add-form";

      const inputs = document.createElement("div");
      inputs.className = "inline-add-inputs";

      const inputTitulo = document.createElement("input");
      inputTitulo.type = "text";
      inputTitulo.className = "input-field";
      inputTitulo.placeholder = "Nova etapa";
      inputTitulo.setAttribute("aria-label", "Título da nova etapa");

      const inputResp = document.createElement("input");
      inputResp.type = "text";
      inputResp.className = "input-field";
      inputResp.placeholder = "Responsável";
      inputResp.setAttribute("aria-label", "Responsável pela etapa");

      inputs.append(inputTitulo, inputResp);

      const btnAdd = document.createElement("button");
      btnAdd.type = "submit";
      btnAdd.className = "btn btn-tonal btn-sm";
      btnAdd.textContent = "+ Adicionar etapa";

      formEtapa.append(inputs, btnAdd);
      formEtapa.addEventListener("submit", (e) => {
        e.preventDefault();
        executarAcaoItem(
          workspace,
          () => trabalho.adicionarEtapa(inputTitulo.value, inputResp.value),
          "Etapa adicionada ao trabalho."
        );
      });
      secGrupo.appendChild(formEtapa);
    }

    wrap.appendChild(secGrupo);
  }

  // Seção de Checklist (AtividadePratica e TrabalhoEmGrupo)
  if (atividade) {
    const checklist = atividade.getChecklist();
    const secCheck = document.createElement("section");
    secCheck.className = "detail-section";

    const head = document.createElement("div");
    head.className = "detail-section-head";
    const hTitle = document.createElement("span");
    hTitle.textContent = "Checklist";
    const feitos = checklist.filter((c) => c.feita).length;
    const hStat = document.createElement("span");
    hStat.className = "tabular";
    hStat.textContent = checklist.length > 0 ? `${feitos}/${checklist.length}` : "Sem passos";
    head.append(hTitle, hStat);
    secCheck.appendChild(head);

    if (checklist.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "subitem-list";
      checklist.forEach((passo, indice) => {
        const li = document.createElement("li");
        li.className = "subitem-row";

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "subitem-toggle";

        const box = document.createElement("span");
        box.className = passo.feita ? "subitem-box feito" : "subitem-box";
        box.appendChild(criarSvgCheck(11));

        const txt = document.createElement("span");
        txt.className = passo.feita ? "subitem-text feito" : "subitem-text";
        txt.textContent = passo.descricao;

        toggleBtn.append(box, txt);
        toggleBtn.addEventListener("click", () => {
          executarAcaoItem(
            workspace,
            () => atividade.alternarItemChecklist(indice),
            passo.feita ? "Passo desmarcado." : "Passo concluído.",
            () => executarAcaoItem(workspace, () => atividade.alternarItemChecklist(indice))
          );
        });

        li.appendChild(toggleBtn);
        ul.appendChild(li);
      });
      secCheck.appendChild(ul);
    }

    if (atividade.estaPendente()) {
      const formCheck = document.createElement("form");
      formCheck.className = "inline-add-form";

      const inputs = document.createElement("div");
      inputs.className = "inline-add-inputs";

      const inputPasso = document.createElement("input");
      inputPasso.type = "text";
      inputPasso.className = "input-field";
      inputPasso.placeholder = "Novo passo do checklist";
      inputPasso.setAttribute("aria-label", "Descrição do novo passo");

      const btnAdd = document.createElement("button");
      btnAdd.type = "submit";
      btnAdd.className = "btn btn-tonal btn-sm";
      btnAdd.textContent = "+ Passo";

      inputs.append(inputPasso, btnAdd);
      formCheck.appendChild(inputs);
      formCheck.addEventListener("submit", (e) => {
        e.preventDefault();
        executarAcaoItem(
          workspace,
          () => atividade.adicionarItemChecklist(inputPasso.value),
          "Passo adicionado ao checklist."
        );
      });
      secCheck.appendChild(formCheck);
    }

    wrap.appendChild(secCheck);
  }

  container.appendChild(wrap);
}

function renderizarTelaDisciplina(): void {
  const workspace = workspaceSelecionado ?? painel.listarWorkspaces()[0];
  if (!workspace) return;
  workspaceSelecionado = workspace;

  renderizarDetalhesCabecalhoWorkspace(workspace);
  sincronizarControlesWorkspaceNoDom();

  const itens = obterItensFiltradosOuOrdenados(workspace);
  const arquivados = workspace.listarItensArquivados();

  // Status de filtros ativos
  const statusBar = document.getElementById("filter-status-bar");
  const statusText = document.getElementById("filter-status-text");
  const temFiltroAtivo =
    filtroAtual !== "todos" || ordenacaoAtual !== "padrao" || buscaWorkspaceAtual !== "";
  if (statusBar && statusText) {
    statusBar.hidden = !temFiltroAtivo;
    if (temFiltroAtivo) {
      statusText.textContent = `${itens.length} item(ns) exibido(s) com o filtro atual.`;
    }
  }

  // Garante um item válido selecionado no desktop
  let itemSelecionado = itemSelecionadoId
    ? workspace.buscarItemPorId(itemSelecionadoId)
    : undefined;
  if (!itemSelecionado && itens.length > 0 && !ehViewportMobile()) {
    itemSelecionado = itens[0];
    itemSelecionadoId = itemSelecionado.getId();
  } else if (!itemSelecionado) {
    itemSelecionadoId = undefined;
    detalheMobileAberto = false;
  }

  const container = document.getElementById("itens-container");
  if (container) {
    container.innerHTML = "";
    if (itens.length === 0) {
      if (temFiltroAtivo) {
        container.appendChild(
          criarEstadoVazio(
            "Nenhum item encontrado",
            buscaWorkspaceAtual
              ? `Nenhum resultado para "${buscaWorkspaceAtual}" nesta disciplina.`
              : "Nenhum item corresponde ao filtro selecionado.",
            "Limpar filtros",
            limparFiltrosWorkspace
          )
        );
      } else {
        container.appendChild(
          criarEstadoVazio(
            "Disciplina sem itens ativos",
            "Cadastre a primeira atividade ou lembrete desta disciplina.",
            "+ Nova atividade",
            () => abrirModalCriacao("atividade")
          )
        );
      }
    } else {
      for (const item of itens) {
        container.appendChild(
          criarLinhaItem(item, workspace, {
            selecionado: !ehViewportMobile() && itemSelecionado?.getId() === item.getId(),
          })
        );
      }
    }
  }

  // Arquivados recolhidos
  const arqWrapper = document.getElementById("arquivados-wrapper");
  const arqTitulo = document.getElementById("arquivados-titulo");
  const arqContainer = document.getElementById("arquivados-container");
  if (arqWrapper && arqTitulo && arqContainer) {
    arqWrapper.hidden = arquivados.length === 0;
    arqTitulo.textContent = `Lembretes arquivados (${arquivados.length})`;
    arqContainer.innerHTML = "";
    for (const item of arquivados) {
      arqContainer.appendChild(
        criarLinhaItem(item, workspace, {
          selecionado: !ehViewportMobile() && itemSelecionado?.getId() === item.getId(),
        })
      );
    }
  }

  renderizarPainelDetalhe(workspace, itemSelecionado);
  atualizarEstadoDetalheMobile();
}

function limparFiltrosWorkspace(): void {
  filtroAtual = "todos";
  ordenacaoAtual = "padrao";
  buscaWorkspaceAtual = "";
  sincronizarControlesWorkspaceNoDom();
  renderizarTelaDisciplina();
  sincronizarUrl();
}

/* ==========================================================================
   DESTINO 3 — MURAL & BUSCA GLOBAL
   ========================================================================== */
function renderizarMuralEBusca(): void {
  const fixados = painel.obterMuralLembretesFixados();
  const contadorFixados = document.getElementById("contador-fixados");
  if (contadorFixados) contadorFixados.textContent = `${fixados.length} fixado(s)`;

  const muralEl = document.getElementById("painel-fixados");
  if (muralEl) {
    muralEl.innerHTML = "";
    if (fixados.length === 0) {
      muralEl.appendChild(
        criarEstadoVazio(
          "Nenhum lembrete fixado",
          "Fixe avisos importantes de aula ou materiais necessários para deixá-los sempre à mão.",
          "+ Novo lembrete",
          () => abrirModalCriacao("lembrete")
        )
      );
    } else {
      for (const lembrete of fixados) {
        const ws = painel.buscarWorkspacePorCodigo(lembrete.getWorkspaceId());
        const card = document.createElement("article");
        card.className = "mural-card";

        const head = document.createElement("div");
        head.className = "mural-card-head";
        const cod = document.createElement("span");
        cod.className = "mural-card-code";
        cod.textContent = ws ? `${ws.getCodigo()} · ${ws.getNome()}` : lembrete.getWorkspaceId();
        const etq = document.createElement("span");
        etq.textContent = lembrete.getEtiqueta();
        head.append(cod, etq);

        const body = document.createElement("div");
        const titulo = document.createElement("h3");
        titulo.className = "mural-card-title";
        titulo.textContent = lembrete.getTitulo();
        body.appendChild(titulo);

        if (lembrete.getDescricao()) {
          const desc = document.createElement("p");
          desc.className = "mural-card-desc";
          desc.textContent = lembrete.getDescricao();
          body.appendChild(desc);
        }

        const foot = document.createElement("div");
        foot.className = "mural-card-foot";
        const dataAviso = lembrete.getDataAviso();
        const avisoEl = document.createElement("span");
        avisoEl.className = "tabular";
        avisoEl.textContent = dataAviso ? `Aviso: ${formatarDataCurta(dataAviso)}` : "Sem data";

        const actions = document.createElement("div");
        actions.className = "detail-actions-main";

        if (ws) {
          const btnDesafixar = document.createElement("button");
          btnDesafixar.type = "button";
          btnDesafixar.className = "btn btn-text";
          btnDesafixar.textContent = "Desafixar";
          btnDesafixar.addEventListener("click", () => {
            executarAcaoItem(
              ws,
              () => lembrete.alternarFixacao(),
              "Lembrete removido do mural.",
              () => executarAcaoItem(ws, () => lembrete.alternarFixacao())
            );
          });

          const btnAbrir = document.createElement("button");
          btnAbrir.type = "button";
          btnAbrir.className = "btn btn-text";
          btnAbrir.textContent = "Abrir";
          btnAbrir.addEventListener("click", () => selecionarItemNoWorkspace(lembrete));

          actions.append(btnDesafixar, btnAbrir);
        }

        foot.append(avisoEl, actions);
        card.append(head, body, foot);
        muralEl.appendChild(card);
      }
    }
  }

  // Busca global
  const btnLimpar = document.getElementById("btn-limpar-busca-global");
  const secaoRes = document.getElementById("secao-resultados-busca");
  const contadorRes = document.getElementById("contador-busca-global");
  const listaRes = document.getElementById("painel-busca");

  if (btnLimpar) btnLimpar.hidden = buscaGlobalAtual === "";
  if (!secaoRes || !listaRes) return;

  if (buscaGlobalAtual === "") {
    secaoRes.hidden = true;
    listaRes.innerHTML = "";
    return;
  }

  const resultados = painel.buscarGlobalPorTexto(buscaGlobalAtual);
  secaoRes.hidden = false;
  if (contadorRes) contadorRes.textContent = `${resultados.length} resultado(s)`;
  listaRes.innerHTML = "";

  if (resultados.length === 0) {
    listaRes.appendChild(
      criarEstadoVazio(
        "Nenhum resultado encontrado",
        `Não encontramos itens ativos com "${buscaGlobalAtual}".`,
        "Limpar busca",
        () => {
          buscaGlobalAtual = "";
          const input = document.getElementById("campo-busca") as HTMLInputElement | null;
          if (input) input.value = "";
          renderizarMuralEBusca();
        }
      )
    );
    return;
  }

  for (const item of resultados) {
    const ws = painel.buscarWorkspacePorCodigo(item.getWorkspaceId());
    if (ws) {
      listaRes.appendChild(criarLinhaItem(item, ws, { mostrarDisciplina: true }));
    }
  }
}

/* ==========================================================================
   MODAL DE CRIAÇÃO SOB DEMANDA (Atividade / Trabalho / Lembrete)
   ========================================================================== */
function formularioTemRascunho(tipo: TipoCriacao): boolean {
  if (tipo === "atividade") {
    const grupoMarcado =
      (document.getElementById("campo-grupo") as HTMLInputElement | null)?.checked ?? false;
    return Boolean(
      valorDe("campo-titulo") ||
        valorDe("campo-descricao") ||
        valorDe("campo-data-limite") ||
        grupoMarcado ||
        valorDe("campo-colegas") ||
        valorDe("campo-papel")
    );
  }
  const fixadoMarcado =
    (document.getElementById("campo-lembrete-fixado") as HTMLInputElement | null)?.checked ?? false;
  return Boolean(
    valorDe("campo-lembrete-titulo") ||
      valorDe("campo-lembrete-descricao") ||
      valorDe("campo-lembrete-etiqueta") ||
      valorDe("campo-lembrete-data-aviso") ||
      fixadoMarcado
  );
}

function preencherSelectDisciplinas(selectId: string, preservarSelecao = false): void {
  const select = document.getElementById(selectId) as HTMLSelectElement | null;
  if (!select) return;
  const valorAnterior = select.value;
  const workspaces = painel.listarWorkspaces();
  select.innerHTML = "";
  for (const ws of workspaces) {
    const opt = document.createElement("option");
    opt.value = ws.getCodigo();
    opt.textContent = `${ws.getCodigo()} — ${ws.getNome()}`;
    select.appendChild(opt);
  }
  if (
    preservarSelecao &&
    valorAnterior &&
    workspaces.some((ws) => ws.getCodigo() === valorAnterior)
  ) {
    select.value = valorAnterior;
  } else if (workspaceSelecionado) {
    select.value = workspaceSelecionado.getCodigo();
  }
}

function alternarTipoCriacao(tipo: TipoCriacao): void {
  const formAtiv = document.getElementById("form-atividade");
  const formLemb = document.getElementById("form-lembrete");
  const tituloModal = document.getElementById("modal-criar-titulo");

  if (formAtiv) formAtiv.hidden = tipo !== "atividade";
  if (formLemb) formLemb.hidden = tipo !== "lembrete";
  if (tituloModal) {
    tituloModal.textContent = tipo === "atividade" ? "Nova atividade" : "Novo lembrete";
  }

  for (const tab of document.querySelectorAll<HTMLButtonElement>("[data-tipo-criacao]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.tipoCriacao === tipo));
  }
}

function abrirModalCriacao(tipo: TipoCriacao): void {
  ultimoFocoAntesModal = document.activeElement as HTMLElement | null;
  preencherSelectDisciplinas("campo-atividade-workspace", formularioTemRascunho("atividade"));
  preencherSelectDisciplinas("campo-lembrete-workspace", formularioTemRascunho("lembrete"));
  alternarTipoCriacao(tipo);
  mostrarErroFormulario("", "form-erro");
  mostrarErroFormulario("", "form-lembrete-erro");

  const modal = document.getElementById("modal-criar");
  if (modal) modal.hidden = false;

  const primeiroCampo = document.getElementById(
    tipo === "atividade" ? "campo-titulo" : "campo-lembrete-titulo"
  ) as HTMLInputElement | null;
  primeiroCampo?.focus();
}

function limparFormulariosCriacao(): void {
  (document.getElementById("form-atividade") as HTMLFormElement | null)?.reset();
  (document.getElementById("form-lembrete") as HTMLFormElement | null)?.reset();
  alternarCamposGrupo();
  mostrarErroFormulario("", "form-erro");
  mostrarErroFormulario("", "form-lembrete-erro");
}

function fecharModalCriacao(): void {
  const modal = document.getElementById("modal-criar");
  if (modal) modal.hidden = true;
  ultimoFocoAntesModal?.focus();
}

function valorDe(id: string): string {
  const el = document.getElementById(id) as
    | HTMLInputElement
    | HTMLTextAreaElement
    | HTMLSelectElement
    | null;
  return el ? el.value.trim() : "";
}

function mostrarErroFormulario(mensagem: string, elementId: string): void {
  const erroEl = document.getElementById(elementId);
  if (!erroEl) return;
  erroEl.textContent = mensagem;
  if (mensagem) dispararShake(erroEl);
}

function alternarCamposGrupo(): void {
  const grupoEl = document.getElementById("campo-grupo") as HTMLInputElement | null;
  const camposEl = document.getElementById("campos-grupo");
  if (grupoEl && camposEl) camposEl.hidden = !grupoEl.checked;
}

function tratarEnvioAtividade(evento: Event): void {
  evento.preventDefault();
  const ws = painel.buscarWorkspacePorCodigo(valorDe("campo-atividade-workspace"));
  if (!ws) {
    mostrarErroFormulario("Selecione uma disciplina válida antes de salvar.", "form-erro");
    return;
  }

  let novoItem: ItemAcademico;
  try {
    const dataTexto = valorDe("campo-data-limite");
    const id = `${ws.getCodigo().toLowerCase()}-${Date.now()}`;
    const titulo = valorDe("campo-titulo");
    const descricao = valorDe("campo-descricao");
    const dataLimite = new Date(`${dataTexto}T23:59:59`);
    const origem = valorDe("campo-origem") as OrigemAtividade;
    const ehGrupo = (document.getElementById("campo-grupo") as HTMLInputElement).checked;

    novoItem = ehGrupo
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

    ws.adicionarItem(novoItem);
  } catch (erro) {
    mostrarErroFormulario((erro as Error).message, "form-erro");
    return;
  }

  limparFormulariosCriacao();
  fecharModalCriacao();
  salvarPainel(painel);
  abrirWorkspace(ws, { itemId: novoItem.getId(), filtro: "todos" });
  renderizarPainelGeral();
  renderizarMuralEBusca();
  exibirToast(`Atividade adicionada em ${ws.getCodigo()}.`);
}

function tratarEnvioLembrete(evento: Event): void {
  evento.preventDefault();
  const ws = painel.buscarWorkspacePorCodigo(valorDe("campo-lembrete-workspace"));
  if (!ws) {
    mostrarErroFormulario("Selecione uma disciplina válida antes de salvar.", "form-lembrete-erro");
    return;
  }

  let novoLembrete: Lembrete;
  try {
    const id = `${ws.getCodigo().toLowerCase()}-${Date.now()}`;
    const titulo = valorDe("campo-lembrete-titulo");
    const descricao = valorDe("campo-lembrete-descricao");
    const etiqueta = valorDe("campo-lembrete-etiqueta");
    const dataAvisoTexto = valorDe("campo-lembrete-data-aviso");
    const dataAviso = dataAvisoTexto ? new Date(`${dataAvisoTexto}T23:59:59`) : undefined;
    const fixado = (document.getElementById("campo-lembrete-fixado") as HTMLInputElement).checked;

    novoLembrete = new Lembrete(
      id,
      titulo,
      descricao,
      ws.getCodigo(),
      etiqueta,
      fixado,
      dataAviso
    );

    ws.adicionarItem(novoLembrete);
  } catch (erro) {
    mostrarErroFormulario((erro as Error).message, "form-lembrete-erro");
    return;
  }

  limparFormulariosCriacao();
  fecharModalCriacao();
  salvarPainel(painel);
  abrirWorkspace(ws, { itemId: novoLembrete.getId(), filtro: "todos" });
  renderizarPainelGeral();
  renderizarMuralEBusca();
  exibirToast(`Lembrete salvo em ${ws.getCodigo()}.`);
}

/* ==========================================================================
   MODAL DE CONFIRMAÇÃO EXPLÍCITA (Ação Destrutiva Irreversível)
   ========================================================================== */
function abrirModalConfirmacaoExclusao(workspace: Workspace, item: ItemAcademico): void {
  ultimoFocoAntesModal = document.activeElement as HTMLElement | null;
  exclusaoPendente = { workspace, item };

  const tituloEl = document.getElementById("exclusao-item-titulo");
  if (tituloEl) tituloEl.textContent = `"${item.getTitulo()}"`;

  const modal = document.getElementById("modal-confirmar-exclusao");
  if (modal) modal.hidden = false;

  document.getElementById("btn-cancelar-exclusao")?.focus();
}

function fecharModalConfirmacaoExclusao(): void {
  exclusaoPendente = undefined;
  const modal = document.getElementById("modal-confirmar-exclusao");
  if (modal) modal.hidden = true;
  ultimoFocoAntesModal?.focus();
}

function confirmarExclusaoPendente(): void {
  if (!exclusaoPendente) return;
  const { workspace, item } = exclusaoPendente;
  fecharModalConfirmacaoExclusao();
  detalheMobileAberto = false;
  itemSelecionadoId = undefined;
  executarAcaoItem(
    workspace,
    () => workspace.removerItem(item.getId()),
    "Item removido permanentemente."
  );
}

/* ==========================================================================
   ATUALIZAÇÃO GLOBAL & REGISTRO DE EVENTOS
   ========================================================================== */
function atualizarTudo(): void {
  renderizarNavegacaoDisciplinas();
  renderizarPainelGeral();
  renderizarTelaDisciplina();
  renderizarMuralEBusca();
  sincronizarUrl();
}

function configurarEventos(): void {
  // Navegação dos 3 destinos
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-tela]")) {
    btn.addEventListener("click", () => {
      const destino = btn.dataset.tela as Tela | undefined;
      if (destino) mostrarTela(destino);
    });
  }

  // Botões de abrir criação sob demanda
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-abrir-criacao]")) {
    btn.addEventListener("click", () => {
      const tipo = (btn.dataset.abrirCriacao as TipoCriacao) || "atividade";
      abrirModalCriacao(tipo);
    });
  }

  document.getElementById("btn-novo-mobile")?.addEventListener("click", () => {
    abrirModalCriacao(telaAtual === "mural" ? "lembrete" : "atividade");
  });

  // Abas internas do modal de criação
  for (const tab of document.querySelectorAll<HTMLButtonElement>("[data-tipo-criacao]")) {
    tab.addEventListener("click", () => {
      alternarTipoCriacao(tab.dataset.tipoCriacao as TipoCriacao);
    });
  }

  // Fechar modais
  document.getElementById("btn-fechar-modal-criar")?.addEventListener("click", fecharModalCriacao);
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-fechar-modal="criar"]')) {
    btn.addEventListener("click", fecharModalCriacao);
  }
  document.getElementById("modal-criar")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) fecharModalCriacao();
  });

  document.getElementById("btn-fechar-exclusao")?.addEventListener("click", fecharModalConfirmacaoExclusao);
  document.getElementById("btn-cancelar-exclusao")?.addEventListener("click", fecharModalConfirmacaoExclusao);
  document.getElementById("btn-confirmar-exclusao")?.addEventListener("click", confirmarExclusaoPendente);
  document.getElementById("modal-confirmar-exclusao")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) fecharModalConfirmacaoExclusao();
  });

  // Atalho Escape fecha modal aberto
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modalCriar = document.getElementById("modal-criar");
    const modalExcluir = document.getElementById("modal-confirmar-exclusao");
    if (modalExcluir && !modalExcluir.hidden) {
      fecharModalConfirmacaoExclusao();
    } else if (modalCriar && !modalCriar.hidden) {
      fecharModalCriacao();
    }
  });

  // Formulários e limites vindos do domínio
  for (const id of ["campo-descricao", "campo-lembrete-descricao"]) {
    const campo = document.getElementById(id) as HTMLTextAreaElement | null;
    if (campo) campo.maxLength = ItemAcademico.TAMANHO_MAXIMO_DESCRICAO;
  }
  for (const id of ["campo-titulo", "campo-lembrete-titulo"]) {
    const campo = document.getElementById(id) as HTMLInputElement | null;
    if (campo) campo.maxLength = ItemAcademico.TAMANHO_MAXIMO_TITULO;
  }
  document.getElementById("form-atividade")?.addEventListener("submit", tratarEnvioAtividade);
  document.getElementById("campo-grupo")?.addEventListener("change", alternarCamposGrupo);
  document.getElementById("form-lembrete")?.addEventListener("submit", tratarEnvioLembrete);

  // Filtros e ordenação da disciplina (mutuamente exclusivos como antes)
  for (const btn of document.querySelectorAll<HTMLButtonElement>("#filtro-segmented [data-filtro]")) {
    btn.addEventListener("click", () => {
      filtroAtual = (btn.dataset.filtro as FiltroWorkspace) || "todos";
      ordenacaoAtual = "padrao";
      buscaWorkspaceAtual = "";
      renderizarTelaDisciplina();
      sincronizarUrl();
    });
  }

  document.getElementById("ordenacao-workspace")?.addEventListener("change", (e) => {
    ordenacaoAtual = ((e.target as HTMLSelectElement).value as OrdenacaoWorkspace) || "padrao";
    filtroAtual = "todos";
    buscaWorkspaceAtual = "";
    renderizarTelaDisciplina();
    sincronizarUrl();
  });

  document.getElementById("busca-workspace")?.addEventListener("input", (e) => {
    buscaWorkspaceAtual = (e.target as HTMLInputElement).value.trim();
    filtroAtual = "todos";
    ordenacaoAtual = "padrao";
    renderizarTelaDisciplina();
    sincronizarUrl();
  });

  document.getElementById("btn-limpar-filtros")?.addEventListener("click", limparFiltrosWorkspace);

  // Busca global no Mural
  document.getElementById("campo-busca")?.addEventListener("input", (e) => {
    buscaGlobalAtual = (e.target as HTMLInputElement).value.trim();
    renderizarMuralEBusca();
  });

  document.getElementById("btn-limpar-busca-global")?.addEventListener("click", () => {
    buscaGlobalAtual = "";
    const input = document.getElementById("campo-busca") as HTMLInputElement | null;
    if (input) {
      input.value = "";
      input.focus();
    }
    renderizarMuralEBusca();
  });

  // Voltar do detalhe no mobile
  document.getElementById("btn-voltar-lista")?.addEventListener("click", voltarParaListaMobile);

  // Reajuste responsivo limpo somente ao cruzar o breakpoint mobile/desktop
  let eraMobile = ehViewportMobile();
  window.addEventListener("resize", () => {
    const ehMobile = ehViewportMobile();
    if (ehMobile === eraMobile) return;
    eraMobile = ehMobile;
    atualizarEstadoDetalheMobile();
    if (!ehMobile && telaAtual === "disciplinas") {
      renderizarTelaDisciplina();
    }
  });
}

// Inicialização da aplicação
iniciarTema();
restaurarEstadoDaUrl();
configurarEventos();
atualizarTudo();
mostrarTela(telaAtual, false);