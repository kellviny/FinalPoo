import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AtividadePratica } from "../src/domain/AtividadePratica";
import type { ItemAcademico } from "../src/domain/ItemAcademico";
import { Lembrete } from "../src/domain/Lembrete";
import { TrabalhoEmGrupo } from "../src/domain/TrabalhoEmGrupo";
import type { EtapaTrabalho, OrigemAtividade } from "../src/domain/types";
import { Workspace } from "../src/domain/Workspace";

// Relógio fixo dos testes: 10/12/2026 às 12:00:00.000 (horário local)
const AGORA = new Date(2026, 11, 10, 12, 0, 0, 0);
const CODIGO = "ADS01";
const MS_DIA = 24 * 60 * 60 * 1000;
// Criação sempre anterior aos prazos usados (regra dataLimite >= dataCriacao)
const CRIACAO = new Date(2026, 0, 1);

const emMs = (base: Date, delta: number): Date => new Date(base.getTime() + delta);
const ids = (itens: ReadonlyArray<ItemAcademico>): string[] => itens.map((i) => i.getId()).sort();

function criarWorkspace(codigo: string = CODIGO): Workspace {
  return new Workspace(codigo, "Programação Orientada a Objetos", "Prof. Teste");
}

interface OpcoesAtividade {
  concluida?: boolean;
  workspaceId?: string;
  dataCriacao?: Date;
  origem?: OrigemAtividade;
}

function criarAtividade(id: string, dataLimite: Date, opcoes: OpcoesAtividade = {}): AtividadePratica {
  const concluida = opcoes.concluida ?? false;
  return new AtividadePratica(
    id, `Atividade ${id}`, "Descrição", opcoes.workspaceId ?? CODIGO, dataLimite,
    opcoes.origem ?? "PROFESSOR", [], undefined, concluida, concluida ? AGORA : undefined,
    opcoes.dataCriacao ?? CRIACAO
  );
}

function etapa(titulo: string, entregue: boolean): EtapaTrabalho {
  return { titulo, responsavel: "Ana", entregue };
}

function criarTrabalho(
  id: string, dataLimite: Date, etapas: EtapaTrabalho[] = [], concluida: boolean = false
): TrabalhoEmGrupo {
  return new TrabalhoEmGrupo(
    id, `Trabalho ${id}`, "Descrição", CODIGO, dataLimite, ["Ana", "Bruno"], "Relator",
    etapas, "PROFESSOR", [], undefined, concluida, concluida ? AGORA : undefined, CRIACAO
  );
}

// Ajuste aqui se a etiqueta do Lembrete não for texto livre
function criarLembrete(
  id: string, opcoes: { fixado?: boolean; arquivado?: boolean; dataAviso?: Date } = {}
): Lembrete {
  return new Lembrete(
    id, `Lembrete ${id}`, "Descrição", CODIGO, "Prova",
    opcoes.fixado ?? false, opcoes.dataAviso, opcoes.arquivado ?? false, CRIACAO
  );
}

let workspace: Workspace;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AGORA);
  workspace = criarWorkspace();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Workspace - inclusão válida", () => {
  it("começa sem itens", () => {
    expect(workspace.listarItens()).toHaveLength(0);
  });

  it("inclui atividade, trabalho em grupo e lembrete", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarTrabalho("t1", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarLembrete("l1"));

    expect(workspace.listarItens()).toHaveLength(3);
    expect(ids(workspace.listarItens())).toEqual(["a1", "l1", "t1"]);
  });

  it("busca o item incluído pelo id (mesma instância)", () => {
    const atividade = criarAtividade("a1", emMs(AGORA, MS_DIA));
    workspace.adicionarItem(atividade);

    expect(workspace.buscarItemPorId("a1")).toBe(atividade);
  });

  it("retorna undefined ao buscar id inexistente", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));

    expect(workspace.buscarItemPorId("nao-existe")).toBeUndefined();
  });

  it("aceita item quando o código do workspace foi informado com espaços e minúsculas", () => {
    const normalizado = criarWorkspace("  ads01 ");

    expect(() => normalizado.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)))).not.toThrow();
    expect(normalizado.listarItens()).toHaveLength(1);
  });
});

describe("Workspace - inclusão inválida", () => {
  it("rejeita id duplicado e mantém só o primeiro item", () => {
    const primeira = criarAtividade("a1", emMs(AGORA, MS_DIA));
    workspace.adicionarItem(primeira);

    expect(() => workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, 2 * MS_DIA)))).toThrow(Error);
    expect(workspace.listarItens()).toHaveLength(1);
    expect(workspace.buscarItemPorId("a1")).toBe(primeira);
  });

  it("rejeita id duplicado entre tipos diferentes", () => {
    workspace.adicionarItem(criarAtividade("x1", emMs(AGORA, MS_DIA)));

    expect(() => workspace.adicionarItem(criarLembrete("x1"))).toThrow(Error);
    expect(workspace.listarItens()).toHaveLength(1);
  });

  it("rejeita id duplicado que só difere por espaços (o item aplica trim)", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));

    expect(() => workspace.adicionarItem(criarAtividade(" a1 ", emMs(AGORA, MS_DIA)))).toThrow(Error);
    expect(workspace.listarItens()).toHaveLength(1);
  });

  it("rejeita item de outro workspace e não o armazena", () => {
    const deOutro = criarAtividade("a1", emMs(AGORA, MS_DIA), { workspaceId: "POO02" });

    expect(() => workspace.adicionarItem(deOutro)).toThrow(Error);
    expect(workspace.listarItens()).toHaveLength(0);
    expect(workspace.buscarItemPorId("a1")).toBeUndefined();
  });

  it("continua aceitando itens válidos depois de uma rejeição", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));
    expect(() => workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)))).toThrow(Error);

    workspace.adicionarItem(criarAtividade("a2", emMs(AGORA, MS_DIA)));

    expect(ids(workspace.listarItens())).toEqual(["a1", "a2"]);
  });
});

describe("Workspace - itens pendentes", () => {
  it("retorna lista vazia quando não há itens", () => {
    expect(workspace.listarItensPendentes()).toEqual([]);
  });

  it("lista somente atividades e trabalhos pendentes", () => {
    workspace.adicionarItem(criarAtividade("a-pendente", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarAtividade("a-concluida", emMs(AGORA, MS_DIA), { concluida: true }));
    workspace.adicionarItem(criarTrabalho("t-pendente", emMs(AGORA, MS_DIA), [etapa("E1", false)]));
    workspace.adicionarItem(criarTrabalho("t-concluido", emMs(AGORA, MS_DIA), [etapa("E1", true)], true));

    expect(ids(workspace.listarItensPendentes())).toEqual(["a-pendente", "t-pendente"]);
  });

  it("não inclui lembrete com aviso futuro, que a regra do Lembrete considera pendente", () => {
    const lembrete = criarLembrete("l-aviso", { dataAviso: emMs(AGORA, 2 * MS_DIA) });
    workspace.adicionarItem(lembrete);
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));

    expect(lembrete.estaPendente()).toBe(true);
    expect(ids(workspace.listarItensPendentes())).toEqual(["a1"]);
  });

  it("nunca inclui lembretes, mesmo fixados ou arquivados", () => {
    workspace.adicionarItem(criarLembrete("l-fixado", { fixado: true }));
    workspace.adicionarItem(criarLembrete("l-arquivado", { arquivado: true }));
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));

    expect(ids(workspace.listarItensPendentes())).toEqual(["a1"]);
  });

  it("mantém a atividade pendente com prazo vencido", () => {
    workspace.adicionarItem(criarAtividade("a-atrasada", emMs(AGORA, -MS_DIA)));

    expect(ids(workspace.listarItensPendentes())).toEqual(["a-atrasada"]);
  });

  it("tira a atividade da lista depois de marcarComoConcluida", () => {
    const atividade = criarAtividade("a1", emMs(AGORA, MS_DIA));
    workspace.adicionarItem(atividade);
    expect(ids(workspace.listarItensPendentes())).toEqual(["a1"]);

    atividade.marcarComoConcluida();

    expect(workspace.listarItensPendentes()).toEqual([]);
  });

  it("tem o mesmo tamanho que contarAtividadesPendentes", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarTrabalho("t1", emMs(AGORA, MS_DIA), [etapa("E1", false)]));
    workspace.adicionarItem(criarAtividade("a2", emMs(AGORA, MS_DIA), { concluida: true }));
    workspace.adicionarItem(criarLembrete("l1", { dataAviso: emMs(AGORA, 2 * MS_DIA) }));

    expect(workspace.listarItensPendentes()).toHaveLength(workspace.contarAtividadesPendentes());
  });
});

describe("Workspace - itens concluídos", () => {
  it("retorna lista vazia quando não há itens", () => {
    expect(workspace.listarItensConcluidos()).toEqual([]);
  });

  it("lista somente atividades e trabalhos concluídos", () => {
    workspace.adicionarItem(criarAtividade("a-concluida", emMs(AGORA, MS_DIA), { concluida: true }));
    workspace.adicionarItem(criarAtividade("a-pendente", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarTrabalho("t-concluido", emMs(AGORA, MS_DIA), [etapa("E1", true)], true));
    workspace.adicionarItem(criarTrabalho("t-pendente", emMs(AGORA, MS_DIA), [etapa("E1", false)]));

    expect(ids(workspace.listarItensConcluidos())).toEqual(["a-concluida", "t-concluido"]);
  });

  it("nunca inclui lembretes, mesmo fixados ou arquivados", () => {
    workspace.adicionarItem(criarLembrete("l-fixado", { fixado: true }));
    workspace.adicionarItem(criarLembrete("l-arquivado", { arquivado: true }));
    workspace.adicionarItem(criarAtividade("a-concluida", emMs(AGORA, MS_DIA), { concluida: true }));

    expect(ids(workspace.listarItensConcluidos())).toEqual(["a-concluida"]);
  });

  it("inclui a atividade depois de marcarComoConcluida", () => {
    const atividade = criarAtividade("a1", emMs(AGORA, MS_DIA));
    workspace.adicionarItem(atividade);
    expect(workspace.listarItensConcluidos()).toHaveLength(0);

    atividade.marcarComoConcluida();

    expect(ids(workspace.listarItensConcluidos())).toEqual(["a1"]);
  });

  it("trabalho em grupo só entra quando todas as etapas são entregues", () => {
    const trabalho = criarTrabalho("t1", emMs(AGORA, MS_DIA), [etapa("E1", false), etapa("E2", false)]);
    workspace.adicionarItem(trabalho);

    trabalho.marcarEtapaComoEntregue(0);
    expect(() => trabalho.marcarComoConcluida()).toThrow(Error);
    expect(workspace.listarItensConcluidos()).toHaveLength(0);

    trabalho.marcarEtapaComoEntregue(1);
    expect(ids(workspace.listarItensConcluidos())).toEqual(["t1"]);
  });

  it("atividade concluída com prazo vencido continua na lista de concluídos", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, -MS_DIA), { concluida: true }));

    expect(ids(workspace.listarItensConcluidos())).toEqual(["a1"]);
  });
});

describe("Workspace - listarAtividades", () => {
  it("retorna lista vazia quando não há itens", () => {
    expect(workspace.listarAtividades()).toEqual([]);
  });

  it("devolve atividades e trabalhos em grupo, sem lembretes", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarTrabalho("t1", emMs(AGORA, MS_DIA), [etapa("E1", false)]));
    workspace.adicionarItem(criarLembrete("l1"));

    const atividades = workspace.listarAtividades();

    expect(ids(atividades)).toEqual(["a1", "t1"]);
    atividades.forEach((atividade) => expect(atividade).toBeInstanceOf(AtividadePratica));
  });

  it("inclui atividades pendentes e concluídas", () => {
    workspace.adicionarItem(criarAtividade("a-pendente", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarAtividade("a-concluida", emMs(AGORA, MS_DIA), { concluida: true }));
    workspace.adicionarItem(criarTrabalho("t-concluido", emMs(AGORA, MS_DIA), [], true));

    expect(ids(workspace.listarAtividades())).toEqual(["a-concluida", "a-pendente", "t-concluido"]);
  });

  it("retorna vazio quando só há lembretes, inclusive arquivados", () => {
    workspace.adicionarItem(criarLembrete("l1"));
    workspace.adicionarItem(criarLembrete("l2", { arquivado: true }));

    expect(workspace.listarAtividades()).toHaveLength(0);
  });

  it("não altera a coleção interna de itens", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarLembrete("l1"));

    workspace.listarAtividades().pop();

    expect(ids(workspace.listarItens())).toEqual(["a1", "l1"]);
    expect(ids(workspace.listarAtividades())).toEqual(["a1"]);
  });
});

describe("Workspace - itens em atraso", () => {
  it("retorna lista vazia quando não há itens", () => {
    expect(workspace.listarItensEmAtraso()).toEqual([]);
  });

  it("lista somente atividades pendentes com prazo vencido", () => {
    workspace.adicionarItem(criarAtividade("a-vencida", emMs(AGORA, -MS_DIA)));
    workspace.adicionarItem(criarAtividade("a-no-prazo", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarAtividade("a-concluida", emMs(AGORA, -MS_DIA), { concluida: true }));
    workspace.adicionarItem(criarTrabalho("t-vencido", emMs(AGORA, -MS_DIA), [etapa("E1", false)]));
    workspace.adicionarItem(criarTrabalho("t-no-prazo", emMs(AGORA, MS_DIA), [etapa("E1", false)]));

    const emAtraso = workspace.listarItensEmAtraso();

    expect(ids(emAtraso)).toEqual(["a-vencida", "t-vencido"]);
    emAtraso.forEach((item) => expect(item).toBeInstanceOf(AtividadePratica));
  });

  it("nunca inclui lembretes, mesmo com data de aviso passada", () => {
    workspace.adicionarItem(criarLembrete("l1", { dataAviso: emMs(AGORA, -MS_DIA) }));

    expect(workspace.listarItensEmAtraso()).toHaveLength(0);
  });

  it("atividade sai da lista de atraso ao ser concluída", () => {
    const atividade = criarAtividade("a1", emMs(AGORA, -MS_DIA));
    workspace.adicionarItem(atividade);
    expect(ids(workspace.listarItensEmAtraso())).toEqual(["a1"]);

    atividade.marcarComoConcluida();

    expect(workspace.listarItensEmAtraso()).toHaveLength(0);
    expect(ids(workspace.listarItensConcluidos())).toEqual(["a1"]);
  });

  it("trabalho vencido sai do atraso quando a última etapa é entregue", () => {
    const trabalho = criarTrabalho("t1", emMs(AGORA, -MS_DIA), [etapa("E1", true), etapa("E2", false)]);
    workspace.adicionarItem(trabalho);
    expect(ids(workspace.listarItensEmAtraso())).toEqual(["t1"]);

    trabalho.marcarEtapaComoEntregue(1);

    expect(workspace.listarItensEmAtraso()).toHaveLength(0);
  });

  it("é consistente com verificarSeAtrasada de cada atividade", () => {
    const itens = [
      criarAtividade("a1", emMs(AGORA, -1)),
      criarAtividade("a2", AGORA),
      criarAtividade("a3", emMs(AGORA, 1)),
      criarAtividade("a4", emMs(AGORA, -MS_DIA), { concluida: true })
    ];
    itens.forEach((item) => workspace.adicionarItem(item));

    const esperados = itens.filter((item) => item.verificarSeAtrasada()).map((item) => item.getId());

    expect(ids(workspace.listarItensEmAtraso())).toEqual(esperados.sort());
  });
});

describe("Workspace - bordas de data", () => {
  it("prazo 1 ms antes de agora está em atraso", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, -1)));

    expect(ids(workspace.listarItensEmAtraso())).toEqual(["a1"]);
  });

  it("prazo exatamente igual a agora ainda não está em atraso", () => {
    workspace.adicionarItem(criarAtividade("a1", AGORA));

    expect(workspace.listarItensEmAtraso()).toHaveLength(0);
  });

  it("prazo 1 ms depois de agora não está em atraso", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, 1)));

    expect(workspace.listarItensEmAtraso()).toHaveLength(0);
  });

  it("passa a estar em atraso exatamente 1 ms depois do prazo", () => {
    workspace.adicionarItem(criarAtividade("a1", AGORA));
    expect(workspace.listarItensEmAtraso()).toHaveLength(0);

    vi.setSystemTime(emMs(AGORA, 1));

    expect(ids(workspace.listarItensEmAtraso())).toEqual(["a1"]);
  });

  it("prazo no fim do dia só vence na virada para o dia seguinte", () => {
    const fimDoDia = new Date(2026, 11, 10, 23, 59, 59, 999);
    workspace.adicionarItem(criarAtividade("a1", fimDoDia));

    expect(workspace.listarItensEmAtraso()).toHaveLength(0);

    vi.setSystemTime(fimDoDia);
    expect(workspace.listarItensEmAtraso()).toHaveLength(0);

    vi.setSystemTime(new Date(2026, 11, 11, 0, 0, 0, 0));
    expect(ids(workspace.listarItensEmAtraso())).toEqual(["a1"]);
  });

  it("aceita prazo igual à data de criação e o considera em atraso depois dela", () => {
    const criacaoEPrazo = emMs(AGORA, -60 * 60 * 1000);
    workspace.adicionarItem(criarAtividade("a1", criacaoEPrazo, { dataCriacao: criacaoEPrazo }));

    expect(ids(workspace.listarItensEmAtraso())).toEqual(["a1"]);
  });

  it("conclusão no instante do prazo mantém a atividade fora do atraso após o vencimento", () => {
    const atividade = criarAtividade("a1", AGORA);
    workspace.adicionarItem(atividade);

    atividade.marcarComoConcluida();
    vi.setSystemTime(emMs(AGORA, MS_DIA));

    expect(workspace.listarItensEmAtraso()).toHaveLength(0);
    expect(ids(workspace.listarItensConcluidos())).toEqual(["a1"]);
  });
});

describe("Workspace - ordenarAtividadesPorPrazo", () => {
  it("ordena do prazo mais próximo para o mais distante, sem lembretes", () => {
    workspace.adicionarItem(criarAtividade("a-longe", emMs(AGORA, 5 * MS_DIA)));
    workspace.adicionarItem(criarLembrete("l1", { fixado: true }));
    workspace.adicionarItem(criarTrabalho("t-meio", emMs(AGORA, 3 * MS_DIA)));
    workspace.adicionarItem(criarAtividade("a-perto", emMs(AGORA, MS_DIA)));

    const ordem = workspace.ordenarAtividadesPorPrazo().map((atividade) => atividade.getId());

    expect(ordem).toEqual(["a-perto", "t-meio", "a-longe"]);
  });
});

describe("Workspace - ordenarPorDataCadastro", () => {
  const prazo = emMs(AGORA, 5 * MS_DIA);

  it("ordena do cadastro mais antigo para o mais recente, incluindo lembretes", () => {
    const lembreteAntigo = new Lembrete(
      "l-antigo", "Lembrete antigo", "Descrição", CODIGO, "Prova",
      false, undefined, false, emMs(CRIACAO, MS_DIA)
    );
    workspace.adicionarItem(criarAtividade("a-recente", prazo, { dataCriacao: emMs(CRIACAO, 3 * MS_DIA) }));
    workspace.adicionarItem(criarAtividade("a-meio", prazo, { dataCriacao: emMs(CRIACAO, 2 * MS_DIA) }));
    workspace.adicionarItem(lembreteAntigo);

    const ordem = workspace.ordenarPorDataCadastro().map((item) => item.getId());

    expect(ordem).toEqual(["l-antigo", "a-meio", "a-recente"]);
  });

  it("não inclui lembretes arquivados, que a tela mostra à parte", () => {
    workspace.adicionarItem(criarAtividade("a1", prazo));
    workspace.adicionarItem(criarLembrete("l-ativo"));
    workspace.adicionarItem(criarLembrete("l-arquivado", { arquivado: true }));

    const ordenados = workspace.ordenarPorDataCadastro();

    expect(ids(ordenados)).toEqual(["a1", "l-ativo"]);
    expect(ids(workspace.listarItensArquivados())).toEqual(["l-arquivado"]);
  });

  it("volta a incluir o lembrete depois de desarquivado", () => {
    const lembrete = criarLembrete("l1", { arquivado: true });
    workspace.adicionarItem(lembrete);
    expect(workspace.ordenarPorDataCadastro()).toEqual([]);

    lembrete.desarquivar();

    expect(ids(workspace.ordenarPorDataCadastro())).toEqual(["l1"]);
  });

  it("devolve uma cópia: alterar o resultado não muda a coleção do workspace", () => {
    workspace.adicionarItem(criarAtividade("a1", prazo));

    workspace.ordenarPorDataCadastro().pop();

    expect(workspace.listarItens()).toHaveLength(1);
  });
});

describe("Workspace - ordenarAtividadesPorOrigem", () => {
  it("põe as do professor antes das de autoestudo, cada grupo por prazo, sem lembretes", () => {
    workspace.adicionarItem(criarAtividade("auto-perto", emMs(AGORA, MS_DIA), { origem: "AUTOESTUDO" }));
    workspace.adicionarItem(criarAtividade("prof-longe", emMs(AGORA, 5 * MS_DIA)));
    workspace.adicionarItem(criarLembrete("l1"));
    workspace.adicionarItem(criarAtividade("auto-longe", emMs(AGORA, 4 * MS_DIA), { origem: "AUTOESTUDO" }));
    workspace.adicionarItem(criarTrabalho("prof-perto", emMs(AGORA, 2 * MS_DIA)));

    const ordem = workspace.ordenarAtividadesPorOrigem().map((atividade) => atividade.getId());

    expect(ordem).toEqual(["prof-perto", "prof-longe", "auto-perto", "auto-longe"]);
  });

  it("devolve uma cópia: alterar o resultado não muda a coleção do workspace", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));

    workspace.ordenarAtividadesPorOrigem().pop();

    expect(workspace.listarItens()).toHaveLength(1);
  });
});

describe("Workspace - filtrarAtividadesPorOrigem", () => {
  it("separa atividades do professor das de autoestudo, sem lembretes", () => {
    workspace.adicionarItem(criarAtividade("prof", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarAtividade("auto", emMs(AGORA, MS_DIA), { origem: "AUTOESTUDO" }));
    workspace.adicionarItem(criarLembrete("l1"));

    expect(ids(workspace.filtrarAtividadesPorOrigem("AUTOESTUDO"))).toEqual(["auto"]);
    expect(ids(workspace.filtrarAtividadesPorOrigem("PROFESSOR"))).toEqual(["prof"]);
  });
});

describe("Workspace - contarAtividadesPendentes", () => {
  it("conta só atividades pendentes, sem concluídas nem lembretes", () => {
    workspace.adicionarItem(criarAtividade("a1", emMs(AGORA, MS_DIA)));
    workspace.adicionarItem(criarAtividade("a2", emMs(AGORA, -MS_DIA)));
    workspace.adicionarItem(criarAtividade("a3", emMs(AGORA, MS_DIA), { concluida: true }));
    workspace.adicionarItem(criarTrabalho("t1", emMs(AGORA, 2 * MS_DIA)));
    workspace.adicionarItem(criarLembrete("l1"));

    expect(workspace.contarAtividadesPendentes()).toBe(3);
  });

  it("devolve zero em workspace vazio", () => {
    expect(workspace.contarAtividadesPendentes()).toBe(0);
  });
});

describe("Workspace - listarLembretesFixados", () => {
  it("devolve só os lembretes fixados", () => {
    workspace.adicionarItem(criarLembrete("l1", { fixado: true }));
    workspace.adicionarItem(criarLembrete("l2", { fixado: false }));
    workspace.adicionarItem(criarAtividade("a1", new Date(AGORA.getTime() + 86400000)));

    const fixados = workspace.listarLembretesFixados();

    expect(fixados).toHaveLength(1);
    expect(fixados[0].getId()).toBe("l1");
  });

  it("não devolve lembretes fixados que estão arquivados", () => {
    workspace.adicionarItem(criarLembrete("l1", { fixado: true, arquivado: true }));
    workspace.adicionarItem(criarLembrete("l2", { fixado: true }));

    const fixados = workspace.listarLembretesFixados();

    expect(fixados).toHaveLength(1);
    expect(fixados[0].getId()).toBe("l2");
  });

  it("devolve lista vazia quando não há lembretes fixados", () => {
    workspace.adicionarItem(criarLembrete("l1"));

    expect(workspace.listarLembretesFixados()).toEqual([]);
  });
});

describe("Workspace - buscarPorTexto", () => {
  it("encontra pelo título sem diferenciar maiúsculas", () => {
    workspace.adicionarItem(criarLembrete("l1"));

    expect(workspace.buscarPorTexto("LEMBRETE L1")).toHaveLength(1);
  });

  it("encontra pela descrição", () => {
    workspace.adicionarItem(criarLembrete("l1"));

    expect(workspace.buscarPorTexto("descrição")).toHaveLength(1);
  });

  it("ignora espaços extras no termo", () => {
    workspace.adicionarItem(criarLembrete("l1"));

    expect(workspace.buscarPorTexto("   lembrete   ")).toHaveLength(1);
  });

  it("devolve cópia da lista completa quando o termo é vazio", () => {
    workspace.adicionarItem(criarLembrete("l1"));
    workspace.adicionarItem(criarLembrete("l2"));

    const resultado = workspace.buscarPorTexto("   ");

    expect(resultado).toHaveLength(2);
    resultado.pop();
    expect(workspace.listarItens()).toHaveLength(2);
  });

  it("devolve lista vazia quando nada corresponde", () => {
    workspace.adicionarItem(criarLembrete("l1"));

    expect(workspace.buscarPorTexto("xyz")).toEqual([]);
  });

  it("ignora lembretes arquivados, com ou sem termo", () => {
    workspace.adicionarItem(criarLembrete("l-ativo"));
    workspace.adicionarItem(criarLembrete("l-arquivado", { arquivado: true }));

    expect(ids(workspace.buscarPorTexto("lembrete"))).toEqual(["l-ativo"]);
    expect(ids(workspace.buscarPorTexto("l-arquivado"))).toEqual([]);
    expect(ids(workspace.buscarPorTexto(""))).toEqual(["l-ativo"]);
  });

  it("volta a encontrar o lembrete depois de desarquivado", () => {
    const lembrete = criarLembrete("l1", { arquivado: true });
    workspace.adicionarItem(lembrete);
    expect(workspace.buscarPorTexto("lembrete")).toEqual([]);

    lembrete.desarquivar();

    expect(ids(workspace.buscarPorTexto("lembrete"))).toEqual(["l1"]);
  });
});
