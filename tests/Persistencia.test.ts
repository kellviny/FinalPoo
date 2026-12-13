import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AtividadePratica } from "../src/domain/AtividadePratica";
import { Lembrete } from "../src/domain/Lembrete";
import { PainelEstudante } from "../src/domain/PainelEstudante";
import { TrabalhoEmGrupo } from "../src/domain/TrabalhoEmGrupo";
import { Workspace } from "../src/domain/Workspace";
import { DadosIniciais } from "../src/domain/types";
import {
  carregarPainelSalvo,
  CHAVE_ARMAZENAMENTO,
  criarPainelAPartirDeDados,
  salvarPainel,
} from "../src/view/persistencia";

const CRIACAO = new Date(2026, 0, 1);
const PRAZO = new Date(2026, 11, 20, 23, 59, 59);

function criarPainelCompleto(): PainelEstudante {
  const ws = new Workspace("POO", "Programação Orientada a Objetos", "Iallen", "Lab 3", "Seg 19h");

  ws.adicionarItem(
    new AtividadePratica(
      "a1", "Lista de exercícios", "Capítulo 4", "POO", PRAZO, "AUTOESTUDO",
      [{ descricao: "Ler enunciado", feito: true }], "https://exemplo.com", true,
      new Date(2026, 11, 5), CRIACAO
    )
  );
  ws.adicionarItem(
    new TrabalhoEmGrupo(
      "t1", "Projeto final", "Sistema de atividades", "POO", PRAZO, ["Ana", "Bruno"], "Relator",
      [{ titulo: "Modelagem", responsavel: "Ana", entregue: true }], "PROFESSOR", [], undefined,
      false, undefined, CRIACAO
    )
  );
  ws.adicionarItem(
    new Lembrete("l1", "Levar documento", "Dia da prova", "POO", "Prova", true, PRAZO, false, CRIACAO)
  );

  const painel = new PainelEstudante();
  painel.adicionarWorkspace(ws);
  return painel;
}

describe("Persistência - serializar e reconstruir", () => {
  it("o painel reconstruído gera os mesmos dados do original", () => {
    const original = criarPainelCompleto();

    const texto = JSON.stringify(original.paraSerializado());
    const reconstruido = criarPainelAPartirDeDados(JSON.parse(texto) as DadosIniciais);

    expect(reconstruido.paraSerializado()).toEqual(original.paraSerializado());
  });

  it("mantém os tipos e o estado dos itens", () => {
    const texto = JSON.stringify(criarPainelCompleto().paraSerializado());
    const painel = criarPainelAPartirDeDados(JSON.parse(texto) as DadosIniciais);
    const ws = painel.buscarWorkspacePorCodigo("POO");

    expect(ws?.buscarItemPorId("a1")?.obterCategoria()).toBe("Atividade Prática");
    expect(ws?.buscarItemPorId("t1")?.obterCategoria()).toBe("Trabalho em Grupo");
    expect(ws?.buscarItemPorId("a1")?.comoAtividade()?.isConcluida()).toBe(true);
    expect(ws?.listarLembretesFixados()).toHaveLength(1);
  });

  it("grava as datas como texto ISO", () => {
    const dados = criarPainelCompleto().paraSerializado();
    const atividade = dados.workspaces[0].itens[0];

    expect(atividade.dataLimite).toBe(PRAZO.toISOString());
  });

  it("rejeita dados salvos inválidos", () => {
    const dados = criarPainelCompleto().paraSerializado();
    dados.workspaces[0].itens[0].titulo = "   ";

    expect(() => criarPainelAPartirDeDados(dados)).toThrow();
  });
});

describe("Persistência - LocalStorage", () => {
  // Armazenamento falso em memória, porque os testes rodam fora do navegador
  let guardado: Record<string, string>;

  beforeEach(() => {
    guardado = {};
    vi.stubGlobal("localStorage", {
      getItem: (chave: string) => guardado[chave] ?? null,
      setItem: (chave: string, valor: string) => {
        guardado[chave] = valor;
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("devolve undefined quando não há nada salvo", () => {
    expect(carregarPainelSalvo()).toBeUndefined();
  });

  it("carrega o mesmo painel que foi salvo", () => {
    const original = criarPainelCompleto();

    salvarPainel(original);

    expect(carregarPainelSalvo()?.paraSerializado()).toEqual(original.paraSerializado());
  });

  it("devolve undefined quando o texto salvo não é um JSON válido", () => {
    guardado[CHAVE_ARMAZENAMENTO] = "{texto quebrado";

    expect(carregarPainelSalvo()).toBeUndefined();
  });
});
