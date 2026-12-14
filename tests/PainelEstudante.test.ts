import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AtividadePratica } from "../src/domain/AtividadePratica";
import { Lembrete } from "../src/domain/Lembrete";
import { PainelEstudante } from "../src/domain/PainelEstudante";
import { TrabalhoEmGrupo } from "../src/domain/TrabalhoEmGrupo";
import { Workspace } from "../src/domain/Workspace";

// Relógio fixo dos testes: 10/12/2026 às 12:00:00.000 (horário local)
const AGORA = new Date(2026, 11, 10, 12, 0, 0, 0);
const MS_DIA = 24 * 60 * 60 * 1000;
const CRIACAO = new Date(2026, 0, 1);

const emDias = (dias: number): Date => new Date(AGORA.getTime() + dias * MS_DIA);

function criarAtividade(
  id: string, codigo: string, dataLimite: Date, concluida: boolean = false
): AtividadePratica {
  return new AtividadePratica(
    id, `Atividade ${id}`, "Descrição", codigo, dataLimite, "PROFESSOR", [], undefined,
    concluida, concluida ? AGORA : undefined, CRIACAO
  );
}

function criarConcluida(id: string, codigo: string, conclusao: Date): AtividadePratica {
  return new AtividadePratica(
    id, `Atividade ${id}`, "Descrição", codigo, emDias(30), "PROFESSOR", [], undefined,
    true, conclusao, CRIACAO
  );
}

function criarTrabalho(id: string, codigo: string, dataLimite: Date): TrabalhoEmGrupo {
  return new TrabalhoEmGrupo(
    id, `Trabalho ${id}`, "Descrição", codigo, dataLimite, ["Ana"], "Relator",
    [], "PROFESSOR", [], undefined, false, undefined, CRIACAO
  );
}

function criarLembrete(id: string, codigo: string): Lembrete {
  return new Lembrete(id, `Lembrete ${id}`, "Descrição", codigo, "Prova", false, undefined, false, CRIACAO);
}

let painel: PainelEstudante;
let poo: Workspace;
let bd: Workspace;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AGORA);
  painel = new PainelEstudante();
  poo = new Workspace("POO", "Programação Orientada a Objetos", "Prof. A");
  bd = new Workspace("BD", "Banco de Dados", "Prof. B");
  painel.adicionarWorkspace(poo);
  painel.adicionarWorkspace(bd);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PainelEstudante - próximos prazos da semana", () => {
  it("reúne atividades e trabalhos de todos os workspaces em ordem de prazo", () => {
    poo.adicionarItem(criarAtividade("a-5d", "POO", emDias(5)));
    bd.adicionarItem(criarTrabalho("t-2d", "BD", emDias(2)));
    bd.adicionarItem(criarAtividade("a-1d", "BD", emDias(1)));

    const ids = painel.obterProximosPrazosDaSemana().map((a) => a.getId());

    expect(ids).toEqual(["a-1d", "t-2d", "a-5d"]);
  });

  it("ignora lembretes, concluídas, atrasadas e prazos além de 7 dias", () => {
    poo.adicionarItem(criarLembrete("l1", "POO"));
    poo.adicionarItem(criarAtividade("a-concluida", "POO", emDias(2), true));
    poo.adicionarItem(criarAtividade("a-atrasada", "POO", emDias(-1)));
    bd.adicionarItem(criarAtividade("a-longe", "BD", emDias(8)));
    bd.adicionarItem(criarAtividade("a-ok", "BD", emDias(7)));

    const ids = painel.obterProximosPrazosDaSemana().map((a) => a.getId());

    expect(ids).toEqual(["a-ok"]);
  });
});

describe("PainelEstudante - contadores", () => {
  it("contam só atividades de todos os workspaces, sem lembretes", () => {
    poo.adicionarItem(criarAtividade("a1", "POO", emDias(2)));
    poo.adicionarItem(criarAtividade("a2", "POO", emDias(2), true));
    poo.adicionarItem(criarLembrete("l1", "POO"));
    bd.adicionarItem(criarTrabalho("t1", "BD", emDias(-1)));
    bd.adicionarItem(criarLembrete("l2", "BD"));

    expect(painel.contarAtividadesPendentes()).toBe(2);
    expect(painel.contarAtividadesConcluidas()).toBe(1);
    expect(painel.contarAtividadesEmAtraso()).toBe(1);
  });
});

describe("PainelEstudante - concluídas nos últimos dias", () => {
  it("conta só as concluídas dentro da janela, de todos os workspaces", () => {
    poo.adicionarItem(criarConcluida("hoje", "POO", AGORA));
    poo.adicionarItem(criarConcluida("limite", "POO", emDias(-7)));
    bd.adicionarItem(criarConcluida("tres-dias", "BD", emDias(-3)));
    bd.adicionarItem(criarConcluida("vinte-dias", "BD", emDias(-20)));
    bd.adicionarItem(criarConcluida("fora-do-mes", "BD", emDias(-31)));

    expect(painel.contarConcluidasNosUltimosDias(7)).toBe(3);
    expect(painel.contarConcluidasNosUltimosDias(30)).toBe(4);
  });

  it("ignora pendentes e lembretes", () => {
    poo.adicionarItem(criarAtividade("pendente", "POO", emDias(2)));
    poo.adicionarItem(criarLembrete("l1", "POO"));

    expect(painel.contarConcluidasNosUltimosDias(7)).toBe(0);
  });
});

describe("PainelEstudante - concluídas no mês atual", () => {
  it("conta do dia 1º do mês até agora, de todos os workspaces", () => {
    poo.adicionarItem(criarConcluida("hoje", "POO", AGORA));
    poo.adicionarItem(criarConcluida("primeiro-dia", "POO", new Date(2026, 11, 1, 0, 0, 0, 0)));
    bd.adicionarItem(criarConcluida("mes-passado", "BD", new Date(2026, 10, 30, 23, 59, 59, 999)));
    bd.adicionarItem(criarConcluida("mes-passado-recente", "BD", emDias(-15)));

    expect(painel.contarConcluidasNoMesAtual()).toBe(2);
  });

  it("zera na virada do mês, mesmo com conclusões de poucos dias atrás", () => {
    poo.adicionarItem(criarConcluida("fim-dezembro", "POO", new Date(2026, 11, 31, 22, 0)));
    vi.setSystemTime(new Date(2027, 0, 1, 9, 0));

    expect(painel.contarConcluidasNoMesAtual()).toBe(0);
    expect(painel.contarConcluidasNosUltimosDias(7)).toBe(1);
  });

  it("ignora pendentes e lembretes", () => {
    poo.adicionarItem(criarAtividade("pendente", "POO", emDias(2)));
    poo.adicionarItem(criarLembrete("l1", "POO"));

    expect(painel.contarConcluidasNoMesAtual()).toBe(0);
  });
});
