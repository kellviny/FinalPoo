import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AtividadePratica } from "../src/domain/AtividadePratica";
import { ItemAcademico } from "../src/domain/ItemAcademico";
import type { ItemChecklist, OrigemAtividade } from "../src/domain/types";

// Relógio fixo dos testes: 10/12/2026 às 12:00:00.000 (horário local)
const AGORA = new Date(2026, 11, 10, 12, 0, 0, 0);
const CRIACAO = new Date(2026, 0, 1, 8, 0, 0, 0);
const CODIGO = "ADS0304";
const MS_HORA = 60 * 60 * 1000;
const MS_DIA = 24 * MS_HORA;

const emMs = (base: Date, delta: number): Date => new Date(base.getTime() + delta);

interface OpcoesAtividade {
  id?: string;
  titulo?: string;
  descricao?: string;
  workspaceId?: string;
  dataLimite?: Date;
  origem?: OrigemAtividade;
  checklist?: ItemChecklist[];
  linkEntrega?: string;
  concluida?: boolean;
  dataConclusao?: Date;
  dataCriacao?: Date;
}

function criarAtividade(opcoes: OpcoesAtividade = {}): AtividadePratica {
  return new AtividadePratica(
    opcoes.id ?? "atv-1",
    opcoes.titulo ?? "Lista de Exercícios de POO",
    opcoes.descricao ?? "Resolver exercícios de herança e polimorfismo",
    opcoes.workspaceId ?? CODIGO,
    opcoes.dataLimite ?? emMs(AGORA, 3 * MS_DIA),
    opcoes.origem,
    opcoes.checklist,
    opcoes.linkEntrega,
    opcoes.concluida,
    opcoes.dataConclusao,
    opcoes.dataCriacao ?? CRIACAO
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AGORA);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AtividadePratica - criação e encapsulamento", () => {
  it("cria atividade válida com valores padrão esperados", () => {
    const prazo = emMs(AGORA, 5 * MS_DIA);
    const atividade = new AtividadePratica(
      "atv-padrao",
      "Leitura do capítulo 4",
      "Estudar encapsulamento",
      CODIGO,
      prazo
    );

    expect(atividade.getId()).toBe("atv-padrao");
    expect(atividade.getTitulo()).toBe("Leitura do capítulo 4");
    expect(atividade.getDescricao()).toBe("Estudar encapsulamento");
    expect(atividade.getWorkspaceId()).toBe(CODIGO);
    expect(atividade.getDataLimite().getTime()).toBe(prazo.getTime());
    expect(atividade.getDataCriacao().getTime()).toBe(AGORA.getTime());
    expect(atividade.getOrigem()).toBe("PROFESSOR");
    expect(atividade.getChecklist()).toEqual([]);
    expect(atividade.getLinkEntrega()).toBeUndefined();
    expect(atividade.isConcluida()).toBe(false);
    expect(atividade.estaPendente()).toBe(true);
    expect(atividade.getDataConclusao()).toBeUndefined();
  });

  it("aplica trim em id, título, descrição e workspaceId", () => {
    const atividade = criarAtividade({
      id: "  atv-trim  ",
      titulo: "  Implementar classes  ",
      descricao: "  Usar TypeScript estrito  ",
      workspaceId: "  ADS0304  "
    });

    expect(atividade.getId()).toBe("atv-trim");
    expect(atividade.getTitulo()).toBe("Implementar classes");
    expect(atividade.getDescricao()).toBe("Usar TypeScript estrito");
    expect(atividade.getWorkspaceId()).toBe("ADS0304");
  });

  it("aceita origem AUTOESTUDO, checklist, link de entrega e estado já concluído", () => {
    const dataConclusao = emMs(AGORA, -MS_DIA);
    const checklist: ItemChecklist[] = [
      { descricao: "Revisar slides", feita: true },
      { descricao: "Fazer resumo", feita: false }
    ];

    const atividade = criarAtividade({
      origem: "AUTOESTUDO",
      checklist,
      linkEntrega: "https://github.com/aluno/repo",
      concluida: true,
      dataConclusao
    });

    expect(atividade.getOrigem()).toBe("AUTOESTUDO");
    expect(atividade.getChecklist()).toEqual(checklist);
    expect(atividade.getLinkEntrega()).toBe("https://github.com/aluno/repo");
    expect(atividade.isConcluida()).toBe(true);
    expect(atividade.estaPendente()).toBe(false);
    expect(atividade.getDataConclusao()?.getTime()).toBe(dataConclusao.getTime());
  });

  it("aceita dataLimite exatamente igual à dataCriacao", () => {
    const atividade = criarAtividade({
      dataCriacao: CRIACAO,
      dataLimite: new Date(CRIACAO.getTime())
    });

    expect(atividade.getDataLimite().getTime()).toBe(CRIACAO.getTime());
  });

  it("protege o encapsulamento das datas com cópias defensivas", () => {
    const dataCriacao = new Date(CRIACAO.getTime());
    const dataLimite = emMs(AGORA, 2 * MS_DIA);
    const dataConclusao = emMs(AGORA, -MS_HORA);

    const atividade = criarAtividade({
      dataCriacao,
      dataLimite,
      concluida: true,
      dataConclusao
    });

    // Mutação nas referências passadas ao construtor
    dataCriacao.setFullYear(2000);
    dataLimite.setFullYear(2000);
    dataConclusao.setFullYear(2000);

    expect(atividade.getDataCriacao().getTime()).toBe(CRIACAO.getTime());
    expect(atividade.getDataLimite().getTime()).toBe(emMs(AGORA, 2 * MS_DIA).getTime());
    expect(atividade.getDataConclusao()?.getTime()).toBe(emMs(AGORA, -MS_HORA).getTime());

    // Mutação nas instâncias retornadas pelos getters
    atividade.getDataCriacao().setFullYear(1999);
    atividade.getDataLimite().setFullYear(1999);
    atividade.getDataConclusao()?.setFullYear(1999);

    expect(atividade.getDataCriacao().getTime()).toBe(CRIACAO.getTime());
    expect(atividade.getDataLimite().getTime()).toBe(emMs(AGORA, 2 * MS_DIA).getTime());
    expect(atividade.getDataConclusao()?.getTime()).toBe(emMs(AGORA, -MS_HORA).getTime());
  });

  it("protege o encapsulamento do checklist na entrada e na saída", () => {
    const checklistOriginal: ItemChecklist[] = [{ descricao: "Passo 1", feita: false }];
    const atividade = criarAtividade({ checklist: checklistOriginal });

    checklistOriginal[0].feita = true;
    checklistOriginal.push({ descricao: "Passo 2", feita: false });

    expect(atividade.getChecklist()).toEqual([{ descricao: "Passo 1", feita: false }]);

    const obtido = atividade.getChecklist();
    obtido[0].descricao = "Alterado externamente";

    expect(atividade.getChecklist()).toEqual([{ descricao: "Passo 1", feita: false }]);
  });
});

describe("AtividadePratica - comportamento polimórfico", () => {
  it("identifica-se como atividade prática e retorna a própria instância em comoAtividade", () => {
    const atividade = criarAtividade({ titulo: "Exercício 1" });

    expect(atividade.obterCategoria()).toBe("Atividade Prática");
    expect(atividade.contaComoAtividade()).toBe(true);
    expect(atividade.estaArquivado()).toBe(false);
    expect(atividade.comoAtividade()).toBe(atividade);
    expect(atividade.obterResumoBasico()).toBe("[Atividade Prática] Exercício 1");
  });

  it("formata exibição com categoria, origem, título e status", () => {
    const pendente = criarAtividade({ titulo: "Lista 1", origem: "PROFESSOR" });
    const concluida = criarAtividade({
      titulo: "Revisão P1",
      origem: "AUTOESTUDO",
      concluida: true,
      dataConclusao: AGORA
    });

    expect(pendente.obterExibicaoFormatada()).toBe(
      "[Atividade Prática - PROFESSOR] Lista 1 (Pendente)"
    );
    expect(concluida.obterExibicaoFormatada()).toBe(
      "[Atividade Prática - AUTOESTUDO] Revisão P1 (Concluída)"
    );
  });
});

describe("AtividadePratica - conclusão", () => {
  it("marca a atividade como concluída e registra a data atual em dataConclusao", () => {
    const atividade = criarAtividade({ titulo: "Entregar diagrama" });

    atividade.marcarComoConcluida();

    expect(atividade.isConcluida()).toBe(true);
    expect(atividade.estaPendente()).toBe(false);
    expect(atividade.getDataConclusao()?.getTime()).toBe(AGORA.getTime());
    expect(atividade.obterExibicaoFormatada()).toBe(
      "[Atividade Prática - PROFESSOR] Entregar diagrama (Concluída)"
    );
  });
});

describe("AtividadePratica - prazos, atraso e dias restantes", () => {
  it("não considera atrasada quando o prazo é futuro ou igual a agora", () => {
    const futura = criarAtividade({ dataLimite: emMs(AGORA, 1) });
    const noLimite = criarAtividade({ dataLimite: AGORA });

    expect(futura.verificarSeAtrasada()).toBe(false);
    expect(noLimite.verificarSeAtrasada()).toBe(false);
  });

  it("considera atrasada quando pendente e o prazo já venceu", () => {
    const vencida = criarAtividade({ dataLimite: emMs(AGORA, -1) });

    expect(vencida.verificarSeAtrasada()).toBe(true);
  });

  it("não considera atrasada quando já está concluída, mesmo com prazo vencido", () => {
    const concluida = criarAtividade({
      dataLimite: emMs(AGORA, -2 * MS_DIA),
      concluida: true,
      dataConclusao: emMs(AGORA, -3 * MS_DIA)
    });

    expect(concluida.verificarSeAtrasada()).toBe(false);

    const vencidaDepoisConcluida = criarAtividade({ dataLimite: emMs(AGORA, -MS_DIA) });
    expect(vencidaDepoisConcluida.verificarSeAtrasada()).toBe(true);

    vencidaDepoisConcluida.marcarComoConcluida();
    expect(vencidaDepoisConcluida.verificarSeAtrasada()).toBe(false);
  });

  it("calcula dias restantes corretamente para prazos futuros, no instante e vencidos", () => {
    expect(criarAtividade({ dataLimite: AGORA }).calcularDiasRestantes()).toBe(0);
    // Mesmo dia de calendário vale 0, ainda que o prazo esteja à frente
    expect(criarAtividade({ dataLimite: emMs(AGORA, 1) }).calcularDiasRestantes()).toBe(0);
    expect(criarAtividade({ dataLimite: emMs(AGORA, 2 * MS_DIA) }).calcularDiasRestantes()).toBe(2);
    expect(
      criarAtividade({ dataLimite: emMs(AGORA, 2 * MS_DIA + 12 * MS_HORA) }).calcularDiasRestantes()
    ).toBe(3);
    expect(criarAtividade({ dataLimite: emMs(AGORA, -MS_DIA) }).calcularDiasRestantes()).toBe(-1);
    expect(
      criarAtividade({ dataLimite: emMs(AGORA, -2 * MS_DIA - 12 * MS_HORA) }).calcularDiasRestantes()
    ).toBe(-2);
  });

  it("atualiza o prazo via setDataLimite com cópia defensiva e recalcula atraso", () => {
    const atividade = criarAtividade({ dataLimite: emMs(AGORA, -MS_DIA) });
    expect(atividade.verificarSeAtrasada()).toBe(true);

    const novoPrazo = emMs(AGORA, 4 * MS_DIA);
    atividade.setDataLimite(novoPrazo);
    novoPrazo.setFullYear(2000);

    expect(atividade.getDataLimite().getTime()).toBe(emMs(AGORA, 4 * MS_DIA).getTime());
    expect(atividade.verificarSeAtrasada()).toBe(false);
    expect(atividade.calcularDiasRestantes()).toBe(4);
  });
});

describe("AtividadePratica - casos de erro", () => {
  it("rejeita id, título ou workspaceId vazios ou apenas espaços", () => {
    expect(() => criarAtividade({ id: "" })).toThrow(Error);
    expect(() => criarAtividade({ id: "   " })).toThrow(Error);
    expect(() => criarAtividade({ titulo: "" })).toThrow(Error);
    expect(() => criarAtividade({ titulo: "   " })).toThrow(Error);
    expect(() => criarAtividade({ workspaceId: "" })).toThrow(Error);
    expect(() => criarAtividade({ workspaceId: "   " })).toThrow(Error);
  });

  it("aceita título no tamanho máximo e rejeita acima dele", () => {
    const maximo = ItemAcademico.TAMANHO_MAXIMO_TITULO;

    expect(criarAtividade({ titulo: "t".repeat(maximo) }).getTitulo()).toHaveLength(maximo);
    expect(criarAtividade({ titulo: ` ${"t".repeat(maximo)} ` }).getTitulo()).toHaveLength(maximo);
    expect(() => criarAtividade({ titulo: "t".repeat(maximo + 1) })).toThrow(
      `Título' aceita no máximo ${maximo} caracteres`
    );
  });

  it("aceita descrição vazia ou só com espaços, guardando texto vazio", () => {
    expect(criarAtividade({ descricao: "" }).getDescricao()).toBe("");
    expect(criarAtividade({ descricao: "   " }).getDescricao()).toBe("");
  });

  it("aceita descrição no tamanho máximo e rejeita acima dele", () => {
    const maximo = ItemAcademico.TAMANHO_MAXIMO_DESCRICAO;

    expect(criarAtividade({ descricao: "a".repeat(maximo) }).getDescricao()).toHaveLength(maximo);
    expect(criarAtividade({ descricao: ` ${"a".repeat(maximo)} ` }).getDescricao()).toHaveLength(maximo);
    expect(() => criarAtividade({ descricao: "a".repeat(maximo + 1) })).toThrow(
      `no máximo ${maximo} caracteres`
    );
  });

  it("rejeita descrição que não é texto (ex.: ausente em dados salvos)", () => {
    expect(
      () =>
        new AtividadePratica(
          "atv-x", "Título", undefined as unknown as string, CODIGO, emMs(AGORA, MS_DIA),
          "PROFESSOR", [], undefined, false, undefined, CRIACAO
        )
    ).toThrow("deve ser um texto");
  });

  it("rejeita dataCriacao, dataLimite ou dataConclusao inválidas", () => {
    const dataInvalida = new Date("data-invalida");

    expect(() => criarAtividade({ dataCriacao: dataInvalida })).toThrow(Error);
    expect(() => criarAtividade({ dataLimite: dataInvalida })).toThrow(Error);
    expect(() => criarAtividade({ concluida: true, dataConclusao: dataInvalida })).toThrow(Error);
  });

  it("rejeita dataLimite anterior à dataCriacao no construtor", () => {
    expect(() =>
      criarAtividade({
        dataCriacao: CRIACAO,
        dataLimite: emMs(CRIACAO, -1)
      })
    ).toThrow(Error);
  });

  it("rejeita setDataLimite com data inválida ou anterior à dataCriacao sem alterar o prazo atual", () => {
    const prazoInicial = emMs(AGORA, 2 * MS_DIA);
    const atividade = criarAtividade({ dataCriacao: CRIACAO, dataLimite: prazoInicial });

    expect(() => atividade.setDataLimite(new Date("invalida"))).toThrow(Error);
    expect(() => atividade.setDataLimite(emMs(CRIACAO, -MS_DIA))).toThrow(Error);
    expect(atividade.getDataLimite().getTime()).toBe(prazoInicial.getTime());
  });
});

describe("AtividadePratica - checklist", () => {
  it("adiciona passo novo com feita = false", () => {
    const atividade = criarAtividade();
    atividade.adicionarItemChecklist("  Ler o capítulo 8  ");
    expect(atividade.getChecklist()).toEqual([{ descricao: "Ler o capítulo 8", feita: false }]);
  });

  it("rejeita passo vazio ou só com espaços", () => {
    const atividade = criarAtividade();
    expect(() => atividade.adicionarItemChecklist("   ")).toThrow(Error);
    expect(atividade.getChecklist()).toHaveLength(0);
  });

  it("alterna o passo e rejeita índice inválido", () => {
    const atividade = criarAtividade({ checklist: [{ descricao: "Passo 1", feita: false }] });
    atividade.alternarItemChecklist(0);
    expect(atividade.getChecklist()[0].feita).toBe(true);
    atividade.alternarItemChecklist(0);
    expect(atividade.getChecklist()[0].feita).toBe(false);
    expect(() => atividade.alternarItemChecklist(1)).toThrow(Error);
    expect(() => atividade.alternarItemChecklist(-1)).toThrow(Error);
  });
});
