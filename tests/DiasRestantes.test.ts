import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AtividadePratica } from "../src/domain/AtividadePratica";
import { TrabalhoEmGrupo } from "../src/domain/TrabalhoEmGrupo";

// Relógio fixo dos testes: 10/12/2026 às 12:00:00.000 (horário local)
const AGORA = new Date(2026, 11, 10, 12, 0, 0, 0);
const CRIACAO = new Date(2026, 0, 1);

function criarAtividade(dataLimite: Date): AtividadePratica {
  return new AtividadePratica("a1", "Atividade", "Descrição", "ADS01", dataLimite, "PROFESSOR", [], undefined, false, undefined, CRIACAO);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AGORA);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AtividadePratica - calcularDiasRestantes (dia de calendário)", () => {
  it("prazo hoje às 23:59 vale 0, e não 1", () => {
    expect(criarAtividade(new Date(2026, 11, 10, 23, 59)).calcularDiasRestantes()).toBe(0);
  });

  it("prazo hoje de manhã, já vencido, vale 0 e nunca -0", () => {
    // toBe usa Object.is, então -0 reprovaria este teste
    expect(criarAtividade(new Date(2026, 11, 10, 8, 0)).calcularDiasRestantes()).toBe(0);
  });

  it("prazo amanhã vale 1, mesmo a poucas horas de distância", () => {
    expect(criarAtividade(new Date(2026, 11, 11, 0, 1)).calcularDiasRestantes()).toBe(1);
    expect(criarAtividade(new Date(2026, 11, 11, 23, 59)).calcularDiasRestantes()).toBe(1);
  });

  it("prazo ontem vale -1, mesmo a poucas horas de distância", () => {
    expect(criarAtividade(new Date(2026, 11, 9, 23, 59)).calcularDiasRestantes()).toBe(-1);
    expect(criarAtividade(new Date(2026, 11, 9, 8, 0)).calcularDiasRestantes()).toBe(-1);
  });

  it("prazo daqui a 7 dias vale 7 e 7 dias atrás vale -7", () => {
    expect(criarAtividade(new Date(2026, 11, 17, 18, 0)).calcularDiasRestantes()).toBe(7);
    expect(criarAtividade(new Date(2026, 11, 3, 18, 0)).calcularDiasRestantes()).toBe(-7);
  });

  it("vale também na virada de mês e de ano", () => {
    vi.setSystemTime(new Date(2026, 11, 31, 22, 0));
    expect(criarAtividade(new Date(2027, 0, 1, 1, 0)).calcularDiasRestantes()).toBe(1);
  });

  it("TrabalhoEmGrupo herda a mesma regra", () => {
    const trabalho = new TrabalhoEmGrupo(
      "t1", "Trabalho", "Descrição", "ADS01", new Date(2026, 11, 12, 9, 0), ["Ana"], "Relator",
      [], "PROFESSOR", [], undefined, false, undefined, CRIACAO
    );
    expect(trabalho.calcularDiasRestantes()).toBe(2);
  });
});
