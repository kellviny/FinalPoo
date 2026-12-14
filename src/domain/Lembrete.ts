import { ItemAcademico } from "./ItemAcademico";
import { ItemSerializado } from "./types";

/**
 * 3.2.4 Subclasse Concreta: Lembrete
 * Representa anotações rápidas, avisos de sala de aula ou recados que não têm
 * entrega formal de trabalho.
 */
export class Lembrete extends ItemAcademico {
  private dataAviso?: Date;
  private fixado: boolean;
  private etiqueta: string;
  private arquivado: boolean;

  constructor(
    id: string,
    titulo: string,
    descricao: string,
    workspaceId: string,
    etiqueta: string,
    fixado: boolean = false,
    dataAviso?: Date,
    arquivado: boolean = false,
    dataCriacao: Date = new Date()
  ) {
    super(id, titulo, descricao, workspaceId, dataCriacao);
    this.validarTextoObrigatorio(etiqueta, "Etiqueta");
    if (dataAviso !== undefined) {
      this.validarDataValida(dataAviso, "Data de Aviso");
    }
    this.etiqueta = etiqueta.trim();
    this.fixado = fixado;
    this.dataAviso = dataAviso ? new Date(dataAviso.getTime()) : undefined;
    this.arquivado = arquivado;
  }

  public obterCategoria(): string {
    return "Lembrete";
  }

  public estaPendente(): boolean {
    // Regra 3.2.4: Por padrão lembretes retornam false para pendência de entrega,
    // a menos que possuam dataAviso futura e o aluno os marque como não arquivados.
    if (this.dataAviso && !this.arquivado) {
      return this.dataAviso.getTime() > new Date().getTime();
    }
    return false;
  }

  public contaComoAtividade(): boolean {
    return false;
  }

  public obterExibicaoFormatada(): string {
    const prefixoFixado = this.fixado ? "[FIXADO] " : "";
    const sufixoAviso = this.dataAviso
      ? ` — Aviso: ${this.dataAviso.toLocaleDateString("pt-BR")}`
      : "";
    const sufixoArquivado = this.arquivado ? " (Arquivado)" : "";

    return `${prefixoFixado}[${this.obterCategoria()} • ${this.etiqueta}] ${this.titulo}${sufixoAviso}${sufixoArquivado}`;
  }

  public alternarFixacao(): void {
    this.fixado = !this.fixado;
  }

  public arquivar(): void {
    this.arquivado = true;
  }

  public desarquivar(): void {
    this.arquivado = false;
  }

  public alternarArquivamento(): void {
    this.arquivado = !this.arquivado;
  }

  public override estaArquivado(): boolean {
    return this.arquivado;
  }

  public override comoLembrete(): Lembrete {
    return this;
  }

  public paraSerializado(): ItemSerializado {
    return {
      id: this.id,
      tipo: "LEMBRETE",
      titulo: this.titulo,
      descricao: this.descricao,
      dataCriacao: this.dataCriacao.toISOString(),
      workspaceId: this.workspaceId,
      dataAviso: this.dataAviso?.toISOString(),
      fixado: this.fixado,
      etiqueta: this.etiqueta,
      arquivado: this.arquivado,
    };
  }

  public isFixado(): boolean {
    return this.fixado;
  }

  public getEtiqueta(): string {
    return this.etiqueta;
  }

  public getDataAviso(): Date | undefined {
    return this.dataAviso ? new Date(this.dataAviso.getTime()) : undefined;
  }
}
