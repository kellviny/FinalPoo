import { describe, expect, it } from "vitest";
import { Lembrete } from "../src/domain/Lembrete";

describe("Lembrete — descrição", () => {
  it("aceita lembrete sem descrição e rejeita descrição acima do limite", () => {
    const semDescricao = new Lembrete("lem-1", "Trazer notebook", "", "ADS0304", "Material");

    expect(semDescricao.getDescricao()).toBe("");
    expect(
      () => new Lembrete("lem-2", "Aviso", "x".repeat(1001), "ADS0304", "Material")
    ).toThrow("no máximo 1000 caracteres");
  });
});

describe("Lembrete — validação e cópia defensiva de dataAviso", () => {
  it("lança erro ao instanciar com dataAviso inválida", () => {
    expect(
      () =>
        new Lembrete(
          "lem-invalido",
          "Prova de POO",
          "Levar caneta",
          "ADS0304",
          "Prova",
          false,
          new Date("data-invalida")
        )
    ).toThrow("A data 'Data de Aviso' é inválida.");
  });

  it("faz cópia defensiva de dataAviso no construtor", () => {
    const dataOriginal = new Date(2026, 11, 20, 10, 0, 0);
    const timestampEsperado = dataOriginal.getTime();

    const lembrete = new Lembrete(
      "lem-copia",
      "Entrega de seminário",
      "Revisar slides",
      "ADS0304",
      "Aviso",
      true,
      dataOriginal
    );

    dataOriginal.setFullYear(2030);

    expect(lembrete.getDataAviso()?.getTime()).toBe(timestampEsperado);
  });

  it("permite criar lembrete sem dataAviso", () => {
    const lembrete = new Lembrete(
      "lem-sem-data",
      "Ler capítulo 5",
      "Revisar encapsulamento",
      "ADS0304",
      "Estudo"
    );

    expect(lembrete.getDataAviso()).toBeUndefined();
  });
});
