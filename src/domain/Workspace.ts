import { AtividadePratica } from "./AtividadePratica";
import { ItemAcademico } from "./ItemAcademico";
import { Lembrete } from "./Lembrete";
import { OrigemAtividade, WorkspaceSerializado } from "./types";

/**
 * 3.1 Workspace de Disciplina
 * Espaço de trabalho isolado que compõe e gerencia a coleção polimórfica de
 * itens acadêmicos (atividades práticas, trabalhos em grupo e lembretes).
 */
export class Workspace {
  private readonly codigo: string;
  private nome: string;
  private professor: string;
  private salaOuLink?: string;
  private horario?: string;
  private readonly itens: ItemAcademico[] = [];

  constructor(
    codigo: string,
    nome: string,
    professor: string,
    salaOuLink?: string,
    horario?: string
  ) {
    if (!codigo || codigo.trim().length === 0) {
      throw new Error("O código da disciplina é obrigatório.");
    }
    if (!nome || nome.trim().length === 0) {
      throw new Error("O nome da disciplina é obrigatório.");
    }

    this.codigo = codigo.trim().toUpperCase();
    this.nome = nome.trim();
    this.professor = professor.trim();
    this.salaOuLink = salaOuLink?.trim();
    this.horario = horario?.trim();
  }

  /**
   * Converte o workspace e todos os seus itens em um objeto simples, pronto para JSON.
   */
  public paraSerializado(): WorkspaceSerializado {
    return {
      codigo: this.codigo,
      nome: this.nome,
      professor: this.professor,
      salaOuLink: this.salaOuLink,
      horario: this.horario,
      itens: this.itens.map((item) => item.paraSerializado()),
    };
  }

  public getCodigo(): string {
    return this.codigo;
  }

  public getNome(): string {
    return this.nome;
  }

  public getProfessor(): string {
    return this.professor;
  }

  public getSalaOuLink(): string | undefined {
    return this.salaOuLink;
  }

  public getHorario(): string | undefined {
    return this.horario;
  }

  public adicionarItem(item: ItemAcademico): void {
    // Impedir inclusão de item com ID duplicado neste workspace
    if (this.buscarItemPorId(item.getId())) {
      throw new Error(`Já existe um item com o ID '${item.getId()}' neste workspace.`);
    }

    // Garantir que o item pertença a este workspace (normalizando o código)
    if (item.getWorkspaceId().trim().toUpperCase() !== this.codigo) {
      throw new Error(
        `O item '${item.getId()}' pertence ao workspace '${item.getWorkspaceId()}', e não a '${this.codigo}'.`
      );
    }

    this.itens.push(item);
  }

  public buscarItemPorId(id: string): ItemAcademico | undefined {
    return this.itens.find((item) => item.getId() === id);
  }

  public removerItem(id: string): boolean {
    const indice = this.itens.findIndex((item) => item.getId() === id);
    if (indice === -1) {
      return false;
    }
    this.itens.splice(indice, 1);
    return true;
  }

  /**
   * Retorna cópia somente-leitura para preservar o encapsulamento da coleção.
   */
  public listarItens(): ReadonlyArray<ItemAcademico> {
    return [...this.itens];
  }

  /**
   * Listagem padrão das telas; listarItens() continua expondo a coleção
   * completa, arquivados inclusive.
   */
  public listarItensAtivos(): ItemAcademico[] {
    return this.itens.filter((item) => !item.estaArquivado());
  }

  public listarItensArquivados(): ItemAcademico[] {
    return this.itens.filter((item) => item.estaArquivado());
  }

  public listarItensPendentes(): ItemAcademico[] {
    // Só atividades entregáveis ainda pendentes (exclui Lembrete, mesmo com aviso futuro),
    // com o mesmo critério de listarItensConcluidos() e dos contadores do painel
    return this.itens.filter((item) => item.contaComoAtividade() && item.estaPendente());
  }

  public listarItensConcluidos(): ItemAcademico[] {
    // Filtrar somente atividades entregáveis já concluídas (exclui Lembrete)
    return this.itens.filter(
      (item) => item.contaComoAtividade() && !item.estaPendente()
    );
  }

  /**
   * Devolve só as atividades (AtividadePratica e TrabalhoEmGrupo), sem lembretes.
   * A conversão usa comoAtividade() em vez de instanceof (livro, seção 8.14).
   */
  public listarAtividades(): AtividadePratica[] {
    const atividades: AtividadePratica[] = [];
    for (const item of this.itens) {
      const atividade = item.comoAtividade();
      if (atividade !== undefined) {
        atividades.push(atividade);
      }
    }
    return atividades;
  }

  public listarItensEmAtraso(): AtividadePratica[] {
    return this.listarAtividades().filter((atividade) => atividade.verificarSeAtrasada());
  }

  /**
   * Devolve os lembretes fixados que não estão arquivados. Arquivado sai das
   * listagens da tela, então também não deve aparecer no mural de fixados.
   */
  public listarLembretesFixados(): Lembrete[] {
    const fixados: Lembrete[] = [];
    for (const item of this.itens) {
      const lembrete = item.comoLembrete();
      if (lembrete !== undefined && lembrete.isFixado() && !lembrete.estaArquivado()) {
        fixados.push(lembrete);
      }
    }
    return fixados;
  }

  /**
   * Busca o termo no título e na descrição, sem diferenciar maiúsculas de
   * minúsculas e ignorando espaços nas pontas. Termo vazio devolve todos os itens
   * ativos. Arquivados ficam de fora, com o mesmo critério de listarItensAtivos().
   */
  public buscarPorTexto(termo: string): ItemAcademico[] {
    const ativos = this.listarItensAtivos();
    const busca = termo.trim().toLowerCase();
    if (!busca) {
      return ativos;
    }
    return ativos.filter(
      (item) =>
        item.getTitulo().toLowerCase().includes(busca) ||
        item.getDescricao().toLowerCase().includes(busca)
    );
  }

  /**
   * Atividades e trabalhos em grupo (pendentes e concluídos), do prazo mais
   * próximo para o mais distante. Lembretes ficam de fora porque não têm prazo.
   */
  public ordenarAtividadesPorPrazo(): AtividadePratica[] {
    return this.listarAtividades().sort(
      (a, b) => a.getDataLimite().getTime() - b.getDataLimite().getTime()
    );
  }

  /**
   * Itens ativos em ordem cronológica de cadastro. Os arquivados ficam de fora,
   * como em listarItensAtivos(), porque a tela os mostra em seção própria.
   */
  public ordenarPorDataCadastro(): ItemAcademico[] {
    return this.listarItensAtivos().sort(
      (a, b) => a.getDataCriacao().getTime() - b.getDataCriacao().getTime()
    );
  }

  /**
   * Critério "Por Origem" do 3.3: demandas do professor primeiro, depois as
   * metas de autoestudo; dentro de cada grupo, do prazo mais próximo ao mais
   * distante. Lembretes ficam de fora porque não têm origem.
   */
  public ordenarAtividadesPorOrigem(): AtividadePratica[] {
    const ordemOrigem: Record<OrigemAtividade, number> = { PROFESSOR: 0, AUTOESTUDO: 1 };
    return this.listarAtividades().sort(
      (a, b) =>
        ordemOrigem[a.getOrigem()] - ordemOrigem[b.getOrigem()] ||
        a.getDataLimite().getTime() - b.getDataLimite().getTime()
    );
  }

  /**
   * Separa as demandas do professor das metas de autoestudo do aluno.
   */
  public filtrarAtividadesPorOrigem(origem: OrigemAtividade): AtividadePratica[] {
    return this.listarAtividades().filter((atividade) => atividade.getOrigem() === origem);
  }

  public obterTotalAtividades(): number {
    return this.itens.filter((item) => item.contaComoAtividade()).length;
  }

  /**
   * Conta só as atividades pendentes (sem lembretes), para o painel mostrar
   * as pendências de cada disciplina.
   */
  public contarAtividadesPendentes(): number {
    return this.listarAtividades().filter((atividade) => atividade.estaPendente()).length;
  }

  public calcularTaxaConclusao(): number {
    const total = this.obterTotalAtividades();
    if (total === 0) {
      return 0;
    }

    const concluidas = this.itens.filter(
      (item) => item.contaComoAtividade() && !item.estaPendente()
    ).length;

    return Math.round((concluidas / total) * 100);
  }
}
