import type { AtividadePratica } from "./AtividadePratica";
import type { Lembrete } from "./Lembrete";
import type { TrabalhoEmGrupo } from "./TrabalhoEmGrupo";
import type { ItemSerializado } from "./types";

/**
 * 3.2.1 Classe Base Abstrata: ItemAcademico
 * Representa qualquer registro armazenado dentro de um Workspace de disciplina.
 *
 * Regra de Arquitetura: 100% isolada de elementos visuais (DOM/HTML/LocalStorage).
 */
export abstract class ItemAcademico {
  /** Limite do título; a tela usa o mesmo valor no maxLength dos campos. */
  public static readonly TAMANHO_MAXIMO_TITULO = 120;

  /** Limite da descrição; a tela usa o mesmo valor no maxLength dos campos. */
  public static readonly TAMANHO_MAXIMO_DESCRICAO = 1000;

  protected readonly id: string;
  protected titulo: string;
  protected descricao: string;
  protected readonly dataCriacao: Date;
  protected readonly workspaceId: string;

  constructor(
    id: string,
    titulo: string,
    descricao: string,
    workspaceId: string,
    dataCriacao: Date = new Date()
  ) {
    // Validar textos obrigatórios e garantir que a data de criação seja válida
    this.validarTextoObrigatorio(id, "ID do item");
    this.validarTextoObrigatorio(titulo, "Título");
    this.validarTamanhoTitulo(titulo);
    this.validarTextoObrigatorio(workspaceId, "ID do Workspace");
    this.validarDescricao(descricao);
    this.validarDataValida(dataCriacao, "Data de Criação");

    this.id = id.trim();
    this.titulo = titulo.trim();
    this.descricao = descricao.trim();
    this.workspaceId = workspaceId.trim();
    this.dataCriacao = new Date(dataCriacao.getTime());
  }

  /**
   * Valida invariantes de textos obrigatórios (não podem ser vazios ou apenas espaços).
   */
  protected validarTextoObrigatorio(valor: string, nomeCampo: string): void {
    if (!valor || valor.trim().length === 0) {
      throw new Error(`O campo '${nomeCampo}' é obrigatório e não pode ser vazio.`);
    }
  }

  /**
   * O título é obrigatório (validado à parte); aqui só se garante o tamanho máximo.
   */
  protected validarTamanhoTitulo(titulo: string): void {
    if (titulo.trim().length > ItemAcademico.TAMANHO_MAXIMO_TITULO) {
      throw new Error(
        `O campo 'Título' aceita no máximo ${ItemAcademico.TAMANHO_MAXIMO_TITULO} caracteres.`
      );
    }
  }

  /**
   * A descrição é opcional (um lembrete rápido pode não ter), mas precisa ser
   * texto e respeitar o tamanho máximo. Só espaços vira descrição vazia.
   */
  protected validarDescricao(descricao: string): void {
    if (typeof descricao !== "string") {
      throw new Error("O campo 'Descrição' deve ser um texto.");
    }
    if (descricao.trim().length > ItemAcademico.TAMANHO_MAXIMO_DESCRICAO) {
      throw new Error(
        `O campo 'Descrição' aceita no máximo ${ItemAcademico.TAMANHO_MAXIMO_DESCRICAO} caracteres.`
      );
    }
  }

  /**
   * Valida se uma data é uma instância real de Date e não representa Invalid Date.
   */
  protected validarDataValida(data: Date, nomeCampo: string): void {
    if (!(data instanceof Date) || Number.isNaN(data.getTime())) {
      throw new Error(`A data '${nomeCampo}' é inválida.`);
    }
  }

  public getId(): string {
    return this.id;
  }

  public getTitulo(): string {
    return this.titulo;
  }

  public getDescricao(): string {
    return this.descricao;
  }

  public getDataCriacao(): Date {
    return new Date(this.dataCriacao.getTime());
  }

  public getWorkspaceId(): string {
    return this.workspaceId;
  }

  public obterResumoBasico(): string {
    return `[${this.obterCategoria()}] ${this.titulo}`;
  }

  /**
   * Devolve este item como AtividadePratica, ou undefined quando ele não é uma atividade.
   * O padrão é undefined (ex.: Lembrete); AtividadePratica sobrescreve e devolve a si mesma.
   * Assim, quem percorre a coleção obtém atividades tipadas sem usar instanceof.
   */
  public comoAtividade(): AtividadePratica | undefined {
    return undefined;
  }

  /**
   * Devolve este item como Lembrete, ou undefined quando ele não é um lembrete.
   * Mesma ideia de comoAtividade(): Lembrete sobrescreve e devolve a si mesmo.
   */
  public comoLembrete(): Lembrete | undefined {
    return undefined;
  }

  /**
   * Devolve este item como TrabalhoEmGrupo, ou undefined quando ele não é um trabalho em grupo.
   * Mesma ideia de comoAtividade(): TrabalhoEmGrupo sobrescreve e devolve a si mesmo.
   */
  public comoTrabalhoEmGrupo(): TrabalhoEmGrupo | undefined {
    return undefined;
  }

  /**
   * Converte o item em um objeto simples (datas como texto ISO), pronto para
   * virar JSON. Cada subclasse completa com os seus campos. O domínio só monta
   * o objeto; quem grava no navegador é a camada de Visão.
   */
  public abstract paraSerializado(): ItemSerializado;

  /**
   * Retorna a categoria textual do item
   * (ex.: "Atividade Prática", "Trabalho em Grupo" ou "Lembrete").
   */
  public abstract obterCategoria(): string;

  /**
   * Indica se o item representa uma obrigação que ainda requer ação do aluno.
   */
  public abstract estaPendente(): boolean;

  /**
   * Indica se o item é uma atividade entregável contabilizada nas métricas da disciplina.
   */
  public abstract contaComoAtividade(): boolean;

  /**
   * Não é abstrato porque só o Lembrete é arquivável. O gancho existe aqui
   * para que os filtros perguntem ao próprio item, em vez de usar instanceof.
   */
  public estaArquivado(): boolean {
    return false;
  }

  /**
   * Retorna um texto resumido e amigável formatado para apresentação.
   */
  public abstract obterExibicaoFormatada(): string;
}
