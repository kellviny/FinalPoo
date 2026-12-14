import { AtividadePratica } from "./AtividadePratica";
import { EtapaTrabalho, ItemChecklist, ItemSerializado, OrigemAtividade } from "./types";

/**
 * 3.2.3 Subclasse Concreta: TrabalhoEmGrupo
 * Representa atividades acadêmicas desenvolvidas em equipe (seminários, projetos ou relatórios).
 * Herda atributos e prazos de uma atividade (dataLimite, concluida, dataConclusao).
 */
export class TrabalhoEmGrupo extends AtividadePratica {
  private readonly colegasDeEquipe: string[];
  private readonly papelDoAluno: string;
  private readonly etapas: EtapaTrabalho[];

  constructor(
    id: string,
    titulo: string,
    descricao: string,
    workspaceId: string,
    dataLimite: Date,
    colegasDeEquipe: string[],
    papelDoAluno: string,
    etapas: EtapaTrabalho[] = [],
    origem: OrigemAtividade = "PROFESSOR",
    checklist: ItemChecklist[] = [],
    linkEntrega?: string,
    concluida: boolean = false,
    dataConclusao?: Date,
    dataCriacao: Date = new Date()
  ) {
    // Repassar atributos herdados para a classe pai AtividadePratica
    super(
      id,
      titulo,
      descricao,
      workspaceId,
      dataLimite,
      origem,
      checklist,
      linkEntrega,
      concluida,
      dataConclusao,
      dataCriacao
    );

    // Validar texto obrigatório e realizar cópia defensiva das coleções
    this.validarTextoObrigatorio(papelDoAluno, "Papel do Aluno");
    this.colegasDeEquipe = [...colegasDeEquipe];
    this.papelDoAluno = papelDoAluno.trim();
    this.etapas = etapas.map((etapa) => ({ ...etapa }));

    // Impedir que o trabalho seja instanciado já concluído se houver etapas pendentes
    if (concluida) {
      this.garantirTodasEtapasEntregues();
    }
  }

  public override comoTrabalhoEmGrupo(): TrabalhoEmGrupo {
    return this;
  }

  public override obterCategoria(): string {
    // Retornar categoria textual específica da subclasse
    return "Trabalho em Grupo";
  }

  public override obterExibicaoFormatada(): string {
    // Incluir progresso percentual da equipe e papel do aluno
    return `[${this.obterCategoria()}] ${this.titulo} — Papel: ${this.papelDoAluno} (${this.calcularProgressoPercentual()}%)`;
  }

  public override marcarComoConcluida(): void {
    // Garantir que todas as etapas estejam entregues antes de marcar como concluído
    this.garantirTodasEtapasEntregues();
    super.marcarComoConcluida();
  }

  /**
   * Divide mais uma parte do trabalho; toda etapa nasce não entregue.
   */
  public adicionarEtapa(titulo: string, responsavel: string): void {
    if (this.concluida) {
      throw new Error("Não é possível adicionar etapas a um trabalho já concluído.");
    }
    this.validarTextoObrigatorio(titulo, "Título da etapa");
    this.validarTextoObrigatorio(responsavel, "Responsável pela etapa");
    this.etapas.push({ titulo: titulo.trim(), responsavel: responsavel.trim(), entregue: false });
  }

  public marcarEtapaComoEntregue(indice: number): void {
    // Validar índice, marcar etapa e verificar conclusão automática de 100%
    if (indice < 0 || indice >= this.etapas.length) {
      throw new Error("Índice de etapa inválido.");
    }
    this.etapas[indice].entregue = true;

    if (this.etapas.length > 0 && this.todasEtapasEntregues() && !this.concluida) {
      this.marcarComoConcluida();
    }
  }

  public calcularProgressoPercentual(): number {
    // Calcular percentual de etapas entregues (ou 100% se concluida)
    if (this.concluida) {
      return 100;
    }

    if (this.etapas.length === 0) {
      return 0;
    }

    let etapasEntregues = 0;
    for (const etapa of this.etapas) {
      if (etapa.entregue) {
        etapasEntregues++;
      }
    }

    return Math.round((etapasEntregues / this.etapas.length) * 100);
  }

  public override paraSerializado(): ItemSerializado {
    // Reaproveita os campos da atividade e acrescenta os do trabalho em grupo
    const dados = super.paraSerializado();
    dados.tipo = "TRABALHO_GRUPO";
    dados.colegasDeEquipe = [...this.colegasDeEquipe];
    dados.papelDoAluno = this.papelDoAluno;
    dados.etapas = this.getEtapas().map((etapa) => ({ ...etapa }));
    return dados;
  }

  public getColegasDeEquipe(): ReadonlyArray<string> {
    // Retornar cópia defensiva para proteger o encapsulamento
    return [...this.colegasDeEquipe];
  }

  public getPapelDoAluno(): string {
    return this.papelDoAluno;
  }

  public getEtapas(): ReadonlyArray<EtapaTrabalho> {
    // Retornar cópia defensiva dos objetos de etapa
    return this.etapas.map((etapa) => ({ ...etapa }));
  }

  private todasEtapasEntregues(): boolean {
    // Verificar se todas as etapas possuem entregue === true
    return this.etapas.every((etapa) => etapa.entregue);
  }

  private garantirTodasEtapasEntregues(): void {
    // Filtrar etapas pendentes e lançar erro listando os títulos faltantes
    const pendentes = this.etapas.filter((etapa) => !etapa.entregue);
    if (pendentes.length > 0) {
      const titulos = pendentes.map((etapa) => `"${etapa.titulo}"`).join(", ");
      throw new Error(
        `Não é possível concluir o trabalho em grupo: ${pendentes.length} etapa(s) pendente(s): ${titulos}.`
      );
    }
  }
}
