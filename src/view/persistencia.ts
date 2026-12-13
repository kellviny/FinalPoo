import {
  AtividadePratica,
  DadosIniciais,
  ItemAcademico,
  ItemSerializado,
  Lembrete,
  PainelEstudante,
  TrabalhoEmGrupo,
  Workspace,
} from "../domain";

/**
 * Camada de Visão — Persistência no navegador (LocalStorage).
 * O domínio só converte seus objetos em dados simples (paraSerializado());
 * ler e gravar no LocalStorage é responsabilidade desta camada.
 */

// O sufixo "v1" permite trocar o formato dos dados no futuro sem misturar versões
export const CHAVE_ARMAZENAMENTO = "academiaflow:v1";

function instanciarItem(raw: ItemSerializado): ItemAcademico {
  const dataCriacao = new Date(raw.dataCriacao);

  if (raw.tipo === "TRABALHO_GRUPO") {
    return new TrabalhoEmGrupo(
      raw.id,
      raw.titulo,
      raw.descricao,
      raw.workspaceId,
      new Date(raw.dataLimite ?? Date.now()),
      raw.colegasDeEquipe ?? [],
      raw.papelDoAluno ?? "Integrante",
      raw.etapas ?? [],
      raw.origem ?? "PROFESSOR",
      raw.checklist ?? [],
      raw.linkEntrega,
      raw.concluida ?? false,
      raw.dataConclusao ? new Date(raw.dataConclusao) : undefined,
      dataCriacao
    );
  }

  if (raw.tipo === "ATIVIDADE_PRATICA") {
    return new AtividadePratica(
      raw.id,
      raw.titulo,
      raw.descricao,
      raw.workspaceId,
      new Date(raw.dataLimite ?? Date.now()),
      raw.origem ?? "PROFESSOR",
      raw.checklist ?? [],
      raw.linkEntrega,
      raw.concluida ?? false,
      raw.dataConclusao ? new Date(raw.dataConclusao) : undefined,
      dataCriacao
    );
  }

  return new Lembrete(
    raw.id,
    raw.titulo,
    raw.descricao,
    raw.workspaceId,
    raw.etiqueta ?? "Geral",
    raw.fixado ?? false,
    raw.dataAviso ? new Date(raw.dataAviso) : undefined,
    raw.arquivado ?? false,
    dataCriacao
  );
}

/**
 * Monta um painel completo a partir de dados simples (JSON inicial ou salvo).
 * As regras do domínio continuam valendo: dado inválido lança erro.
 */
export function criarPainelAPartirDeDados(dados: DadosIniciais): PainelEstudante {
  const painel = new PainelEstudante();

  for (const wsRaw of dados.workspaces) {
    const workspace = new Workspace(
      wsRaw.codigo,
      wsRaw.nome,
      wsRaw.professor,
      wsRaw.salaOuLink,
      wsRaw.horario
    );

    for (const itemRaw of wsRaw.itens) {
      workspace.adicionarItem(instanciarItem(itemRaw));
    }

    painel.adicionarWorkspace(workspace);
  }

  return painel;
}

export function salvarPainel(painel: PainelEstudante): void {
  try {
    const texto = JSON.stringify(painel.paraSerializado());
    localStorage.setItem(CHAVE_ARMAZENAMENTO, texto);
  } catch {
    // Armazenamento cheio ou bloqueado: a aplicação continua funcionando sem salvar
  }
}

/**
 * Devolve o painel salvo no navegador, ou undefined quando não há nada salvo
 * ou os dados salvos estão inválidos (nesse caso a tela usa os dados iniciais).
 */
export function carregarPainelSalvo(): PainelEstudante | undefined {
  try {
    const texto = localStorage.getItem(CHAVE_ARMAZENAMENTO);
    if (texto === null) {
      return undefined;
    }
    return criarPainelAPartirDeDados(JSON.parse(texto) as DadosIniciais);
  } catch {
    return undefined;
  }
}
