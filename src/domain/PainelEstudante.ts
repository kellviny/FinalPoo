import { AtividadePratica } from "./AtividadePratica";
import { ItemAcademico } from "./ItemAcademico";
import { Lembrete } from "./Lembrete";
import { DadosIniciais } from "./types";
import { Workspace } from "./Workspace";

/**
 * 3.4 Painel Geral do Estudante (Dashboard)
 * Gerencia os Workspaces das disciplinas e fornece visão consolidada da rotina
 * acadêmica (próximos prazos da semana, atrasos, mural de lembretes e métricas).
 */
export class PainelEstudante {
  private readonly workspaces: Workspace[] = [];

  public adicionarWorkspace(workspace: Workspace): void {
    const existente = this.buscarWorkspacePorCodigo(workspace.getCodigo());
    if (existente) {
      throw new Error(`Já existe um workspace com o código '${workspace.getCodigo()}'.`);
    }
    this.workspaces.push(workspace);
  }

  public buscarWorkspacePorCodigo(codigo: string): Workspace | undefined {
    const codigoNormalizado = codigo.trim().toUpperCase();
    return this.workspaces.find((ws) => ws.getCodigo() === codigoNormalizado);
  }

  /**
   * Converte todos os workspaces em um objeto simples, no mesmo formato do
   * dados-iniciais.json, para a Visão gravar no navegador.
   */
  public paraSerializado(): DadosIniciais {
    return { workspaces: this.workspaces.map((ws) => ws.paraSerializado()) };
  }

  public listarWorkspaces(): ReadonlyArray<Workspace> {
    return [...this.workspaces];
  }

  public obterProximosPrazosDaSemana(): AtividadePratica[] {
    const limite = new Date().getTime() + 7 * 24 * 60 * 60 * 1000;

    return this.workspaces
      .flatMap((ws) => ws.listarAtividades())
      .filter(
        (atividade) =>
          atividade.estaPendente() &&
          !atividade.verificarSeAtrasada() &&
          atividade.getDataLimite().getTime() <= limite
      )
      .sort((a, b) => a.getDataLimite().getTime() - b.getDataLimite().getTime());
  }
  
  public obterAtividadesEmAtraso(): AtividadePratica[] {
    return this.workspaces
      .flatMap((ws) => ws.listarItensEmAtraso())
      .sort((a, b) => a.getDataLimite().getTime() - b.getDataLimite().getTime());
  }
  
  public obterMuralLembretesFixados(): Lembrete[] {
    return this.workspaces.flatMap((ws) => ws.listarLembretesFixados());
  }

  public buscarGlobalPorTexto(termo: string): ItemAcademico[] {
    return this.workspaces.flatMap((ws) => ws.buscarPorTexto(termo));
  }

  /**
   * Os contadores usam listarAtividades() em vez de contar itens: lembretes
   * não entram nas métricas de entrega, embora vivam no mesmo workspace.
   */
  public contarAtividadesPendentes(): number {
    return this.listarAtividades().filter((atividade) => atividade.estaPendente()).length;
  }

  public contarAtividadesConcluidas(): number {
    return this.listarAtividades().filter((atividade) => !atividade.estaPendente()).length;
  }

  public contarAtividadesEmAtraso(): number {
    return this.obterAtividadesEmAtraso().length;
  }

  /**
   * Atividades concluídas dentro da janela dos últimos `dias` dias (a tela usa
   * 7 para a semana e 30 para o mês). Lembretes não entram na conta.
   */
  public contarConcluidasNosUltimosDias(dias: number): number {
    const agora = new Date().getTime();
    const inicio = agora - dias * 24 * 60 * 60 * 1000;

    return this.listarAtividades().filter((atividade) => {
      const conclusao = atividade.getDataConclusao();
      return (
        conclusao !== undefined &&
        conclusao.getTime() >= inicio &&
        conclusao.getTime() <= agora
      );
    }).length;
  }

  /**
   * Atividades concluídas no mês do calendário atual (do dia 1º até agora).
   * É o contador "Concluídas no mês"; a semana usa os últimos 7 dias.
   */
  public contarConcluidasNoMesAtual(): number {
    const agora = new Date();
    const inicioDoMes = new Date(agora.getFullYear(), agora.getMonth(), 1).getTime();

    return this.listarAtividades().filter((atividade) => {
      const conclusao = atividade.getDataConclusao();
      return (
        conclusao !== undefined &&
        conclusao.getTime() >= inicioDoMes &&
        conclusao.getTime() <= agora.getTime()
      );
    }).length;
  }

  private listarAtividades(): AtividadePratica[] {
    return this.workspaces.flatMap((ws) => ws.listarAtividades());
  }
}
