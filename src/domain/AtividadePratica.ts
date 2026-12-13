import { ItemAcademico } from "./ItemAcademico";
import { ItemChecklist, ItemSerializado, OrigemAtividade } from "./types";

/**
 * 3.2.2 Subclasse Concreta: AtividadePratica
 * Representa atividades individuais a serem realizadas pelo aluno (passadas pelo
 * professor ou metas de autoestudo).
 */
export class AtividadePratica extends ItemAcademico {
  protected dataLimite: Date;
  protected concluida: boolean;
  protected dataConclusao?: Date;
  private readonly origem: OrigemAtividade;
  private readonly checklist: ItemChecklist[];
  private linkEntrega?: string;

  constructor(
    id: string,
    titulo: string,
    descricao: string,
    workspaceId: string,
    dataLimite: Date,
    origem: OrigemAtividade = "PROFESSOR",
    checklist: ItemChecklist[] = [],
    linkEntrega?: string,
    concluida: boolean = false,
    dataConclusao?: Date,
    dataCriacao: Date = new Date()
  ) {
    // Repassar campos base e validar dataLimite e dataConclusao
    super(id, titulo, descricao, workspaceId, dataCriacao);
    this.validarDataLimite(dataLimite);
    if (dataConclusao !== undefined) {
      this.validarDataValida(dataConclusao, "Data de Conclusão");
    }

    // Armazenar cópias defensivas das datas e do checklist
    this.dataLimite = new Date(dataLimite.getTime());
    this.origem = origem;
    this.checklist = checklist.map((item) => ({ ...item }));
    this.linkEntrega = linkEntrega;
    this.concluida = concluida;
    this.dataConclusao = dataConclusao ? new Date(dataConclusao.getTime()) : undefined;
  }

  private validarDataLimite(dataLimite: Date): void {
    // Rejeitar data inexistente/inválida ou anterior à data de criação
    this.validarDataValida(dataLimite, "Data Limite");
    if (dataLimite.getTime() < this.dataCriacao.getTime()) {
      throw new Error("A data limite não pode ser anterior à data de criação.");
    }
  }

  public setDataLimite(novaDataLimite: Date): void {
    // Validar antes de atualizar o prazo da atividade
    this.validarDataLimite(novaDataLimite);
    this.dataLimite = new Date(novaDataLimite.getTime());
  }

  public obterCategoria(): string {
    return "Atividade Prática";
  }

  public estaPendente(): boolean {
    return !this.concluida;
  }

  public contaComoAtividade(): boolean {
    return true;
  }

  public paraSerializado(): ItemSerializado {
    return {
      id: this.id,
      tipo: "ATIVIDADE_PRATICA",
      titulo: this.titulo,
      descricao: this.descricao,
      dataCriacao: this.dataCriacao.toISOString(),
      workspaceId: this.workspaceId,
      dataLimite: this.dataLimite.toISOString(),
      concluida: this.concluida,
      dataConclusao: this.dataConclusao?.toISOString(),
      origem: this.origem,
      checklist: this.getChecklist().map((item) => ({ ...item })),
      linkEntrega: this.linkEntrega,
    };
  }

  public override comoAtividade(): AtividadePratica {
    return this;
  }

  public obterExibicaoFormatada(): string {
    const status = this.concluida ? "Concluída" : "Pendente";
    return `[${this.obterCategoria()} - ${this.origem}] ${this.titulo} (${status})`;
  }

  public marcarComoConcluida(): void {
    this.concluida = true;
    this.dataConclusao = new Date();
  }

  /**
   * Acrescenta um passo novo ao checklist; todo passo nasce não feito.
   */
  public adicionarItemChecklist(descricao: string): void {
    this.validarTextoObrigatorio(descricao, "Descrição do passo");
    this.checklist.push({ descricao: descricao.trim(), feita: false });
  }

  /**
   * Marca o passo como feito ou desfaz a marcação.
   */
  public alternarItemChecklist(indice: number): void {
    if (!Number.isInteger(indice) || indice < 0 || indice >= this.checklist.length) {
      throw new Error("Índice de passo do checklist inválido.");
    }
    this.checklist[indice].feita = !this.checklist[indice].feita;
  }

  public verificarSeAtrasada(): boolean {
    if (!this.estaPendente()) {
      return false;
    }
    return new Date().getTime() > this.dataLimite.getTime();
  }

  /**
   * Conta por dia de calendário: vence hoje = 0, amanhã = 1, ontem = -1.
   * Comparar o horário exato daria "1" para um prazo de hoje às 23:59.
   */
  public calcularDiasRestantes(): number {
    const MS_DIA = 24 * 60 * 60 * 1000;
    const prazo = this.obterInicioDoDia(this.dataLimite);
    const hoje = this.obterInicioDoDia(new Date());
    return Math.round((prazo - hoje) / MS_DIA);
  }

  private obterInicioDoDia(data: Date): number {
    return new Date(data.getFullYear(), data.getMonth(), data.getDate()).getTime();
  }

  public getDataLimite(): Date {
    return new Date(this.dataLimite.getTime());
  }

  public isConcluida(): boolean {
    return this.concluida;
  }

  public getDataConclusao(): Date | undefined {
    return this.dataConclusao ? new Date(this.dataConclusao.getTime()) : undefined;
  }

  public getOrigem(): OrigemAtividade {
    return this.origem;
  }

  public getChecklist(): ReadonlyArray<ItemChecklist> {
    return this.checklist.map((item) => ({ ...item }));
  }

  public getLinkEntrega(): string | undefined {
    return this.linkEntrega;
  }
}
