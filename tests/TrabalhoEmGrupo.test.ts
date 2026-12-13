import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AtividadePratica } from "../src/domain/AtividadePratica";
import { TrabalhoEmGrupo } from "../src/domain/TrabalhoEmGrupo";
import type { EtapaTrabalho, ItemChecklist, OrigemAtividade } from "../src/domain/types";

// Relógio fixo dos testes: 10/12/2026 às 12:00:00.000 (horário local)
const AGORA = new Date(2026, 11, 10, 12, 0, 0, 0);
const CRIACAO = new Date(2026, 0, 1, 8, 0, 0, 0);
const CODIGO = "ADS0304";
const MS_DIA = 24 * 60 * 60 * 1000;

const emMs = (base: Date, delta: number): Date => new Date(base.getTime() + delta);

function etapa(titulo: string, entregue: boolean = false, responsavel: string = "Ana"): EtapaTrabalho {
  return { titulo, responsavel, entregue };
}

interface OpcoesTrabalho {
  id?: string;
  titulo?: string;
  descricao?: string;
  workspaceId?: string;
  dataLimite?: Date;
  colegasDeEquipe?: string[];
  papelDoAluno?: string;
  etapas?: EtapaTrabalho[];
  origem?: OrigemAtividade;
  checklist?: ItemChecklist[];
  linkEntrega?: string;
  concluida?: boolean;
  dataConclusao?: Date;
  dataCriacao?: Date;
}

function criarTrabalho(opcoes: OpcoesTrabalho = {}): TrabalhoEmGrupo {
  return new TrabalhoEmGrupo(
    opcoes.id ?? "trab-1",
    opcoes.titulo ?? "Projeto AcademiaFlow",
    opcoes.descricao ?? "Desenvolver sistema em POO com TypeScript",
    opcoes.workspaceId ?? CODIGO,
    opcoes.dataLimite ?? emMs(AGORA, 5 * MS_DIA),
    opcoes.colegasDeEquipe ?? ["Ana", "Bruno", "Carla"],
    opcoes.papelDoAluno ?? "Modelagem do Domínio",
    opcoes.etapas,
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

describe("TrabalhoEmGrupo - criação, herança e encapsulamento", () => {
  it("cria trabalho válido herdando de AtividadePratica e aplicando trim no papel do aluno", () => {
    const etapas = [etapa("Diagrama UML", true, "Ana"), etapa("Testes unitários", false, "Fredson")];
    const trabalho = criarTrabalho({
      colegasDeEquipe: ["Ana", "Bruno"],
      papelDoAluno: "  Implementação dos testes  ",
      etapas
    });

    expect(trabalho).toBeInstanceOf(AtividadePratica);
    expect(trabalho.getId()).toBe("trab-1");
    expect(trabalho.getColegasDeEquipe()).toEqual(["Ana", "Bruno"]);
    expect(trabalho.getPapelDoAluno()).toBe("Implementação dos testes");
    expect(trabalho.getEtapas()).toEqual(etapas);
    expect(trabalho.isConcluida()).toBe(false);
    expect(trabalho.estaPendente()).toBe(true);
  });

  it("permite instanciar já concluído quando não há etapas ou todas estão entregues", () => {
    const semEtapas = criarTrabalho({
      etapas: [],
      concluida: true,
      dataConclusao: AGORA
    });
    const todasEntregues = criarTrabalho({
      etapas: [etapa("Parte 1", true), etapa("Parte 2", true)],
      concluida: true,
      dataConclusao: AGORA
    });

    expect(semEtapas.isConcluida()).toBe(true);
    expect(semEtapas.estaPendente()).toBe(false);
    expect(semEtapas.calcularProgressoPercentual()).toBe(100);

    expect(todasEntregues.isConcluida()).toBe(true);
    expect(todasEntregues.estaPendente()).toBe(false);
    expect(todasEntregues.calcularProgressoPercentual()).toBe(100);
  });

  it("protege o encapsulamento de colegasDeEquipe e etapas com cópias defensivas", () => {
    const colegasOriginais = ["Ana", "Bruno"];
    const etapasOriginais = [etapa("Modelagem", false, "Ana")];

    const trabalho = criarTrabalho({
      colegasDeEquipe: colegasOriginais,
      etapas: etapasOriginais
    });

    colegasOriginais.push("Invasor");
    etapasOriginais[0].entregue = true;
    etapasOriginais.push(etapa("Extra", true, "Invasor"));

    expect(trabalho.getColegasDeEquipe()).toEqual(["Ana", "Bruno"]);
    expect(trabalho.getEtapas()).toEqual([etapa("Modelagem", false, "Ana")]);

    const etapasObtidas = trabalho.getEtapas();
    etapasObtidas[0].entregue = true;
    etapasObtidas[0].titulo = "Alterado";

    expect(trabalho.getEtapas()).toEqual([etapa("Modelagem", false, "Ana")]);
  });
});

describe("TrabalhoEmGrupo - comportamento polimórfico", () => {
  it("retorna categoria específica, contabiliza como atividade e devolve a si mesmo em comoAtividade", () => {
    const trabalho = criarTrabalho({ titulo: "Seminário de Redes" });

    expect(trabalho.obterCategoria()).toBe("Trabalho em Grupo");
    expect(trabalho.contaComoAtividade()).toBe(true);
    expect(trabalho.estaArquivado()).toBe(false);
    expect(trabalho.comoAtividade()).toBe(trabalho);
    expect(trabalho.obterResumoBasico()).toBe("[Trabalho em Grupo] Seminário de Redes");
  });

  it("formata exibição incluindo categoria, título, papel do aluno e progresso percentual", () => {
    const trabalho = criarTrabalho({
      titulo: "Sistema AcademiaFlow",
      papelDoAluno: "Front-end",
      etapas: [etapa("Layout", true), etapa("Integração", false)]
    });

    expect(trabalho.obterExibicaoFormatada()).toBe(
      "[Trabalho em Grupo] Sistema AcademiaFlow — Papel: Front-end (50%)"
    );

    trabalho.marcarEtapaComoEntregue(1);

    expect(trabalho.obterExibicaoFormatada()).toBe(
      "[Trabalho em Grupo] Sistema AcademiaFlow — Papel: Front-end (100%)"
    );
  });
});

describe("TrabalhoEmGrupo - etapas, progresso e conclusão", () => {
  it("calcula progresso percentual como 0% sem etapas pendentes, arredondado com etapas parciais e 100% quando concluído", () => {
    const semEtapas = criarTrabalho({ etapas: [] });
    expect(semEtapas.calcularProgressoPercentual()).toBe(0);

    semEtapas.marcarComoConcluida();
    expect(semEtapas.calcularProgressoPercentual()).toBe(100);

    const tresEtapas = criarTrabalho({
      etapas: [etapa("E1", true), etapa("E2", false), etapa("E3", false)]
    });
    expect(tresEtapas.calcularProgressoPercentual()).toBe(33);

    tresEtapas.marcarEtapaComoEntregue(1);
    expect(tresEtapas.calcularProgressoPercentual()).toBe(67);
  });

  it("marca etapa individual como entregue e conclui automaticamente ao entregar a última etapa", () => {
    const trabalho = criarTrabalho({
      etapas: [etapa("Modelagem", false), etapa("Implementação", false), etapa("Apresentação", false)]
    });

    trabalho.marcarEtapaComoEntregue(0);
    expect(trabalho.getEtapas()[0].entregue).toBe(true);
    expect(trabalho.isConcluida()).toBe(false);
    expect(trabalho.estaPendente()).toBe(true);
    expect(trabalho.getDataConclusao()).toBeUndefined();

    trabalho.marcarEtapaComoEntregue(1);
    expect(trabalho.isConcluida()).toBe(false);

    trabalho.marcarEtapaComoEntregue(2);
    expect(trabalho.isConcluida()).toBe(true);
    expect(trabalho.estaPendente()).toBe(false);
    expect(trabalho.calcularProgressoPercentual()).toBe(100);
    expect(trabalho.getDataConclusao()?.getTime()).toBe(AGORA.getTime());
  });

  it("mantém estaPendente consistente quando criado com todas as etapas entregues mas concluida=false, e permite concluir", () => {
    const trabalho = criarTrabalho({
      etapas: [etapa("Parte 1", true), etapa("Parte 2", true)],
      concluida: false
    });

    expect(trabalho.isConcluida()).toBe(false);
    expect(trabalho.estaPendente()).toBe(true);
    expect(trabalho.calcularProgressoPercentual()).toBe(100);

    trabalho.marcarComoConcluida();

    expect(trabalho.isConcluida()).toBe(true);
    expect(trabalho.estaPendente()).toBe(false);
    expect(trabalho.getDataConclusao()?.getTime()).toBe(AGORA.getTime());
  });

  it("permite concluir diretamente via marcarComoConcluida quando não possui etapas", () => {
    const trabalho = criarTrabalho({ etapas: [] });

    trabalho.marcarComoConcluida();

    expect(trabalho.isConcluida()).toBe(true);
    expect(trabalho.estaPendente()).toBe(false);
    expect(trabalho.getDataConclusao()?.getTime()).toBe(AGORA.getTime());
  });

  it("deixa de ser considerado atrasado quando todas as etapas são entregues", () => {
    const trabalho = criarTrabalho({
      dataLimite: emMs(AGORA, -MS_DIA),
      etapas: [etapa("E1", true), etapa("E2", false)]
    });

    expect(trabalho.verificarSeAtrasada()).toBe(true);

    trabalho.marcarEtapaComoEntregue(1);

    expect(trabalho.verificarSeAtrasada()).toBe(false);
  });
});

describe("TrabalhoEmGrupo - casos de erro", () => {
  it("rejeita papelDoAluno vazio ou composto apenas por espaços", () => {
    expect(() => criarTrabalho({ papelDoAluno: "" })).toThrow(Error);
    expect(() => criarTrabalho({ papelDoAluno: "   " })).toThrow(Error);
  });

  it("impede instanciar trabalho já concluído se houver etapas pendentes", () => {
    expect(() =>
      criarTrabalho({
        etapas: [etapa("Pesquisa", true), etapa("Slides", false), etapa("Vídeo", false)],
        concluida: true,
        dataConclusao: AGORA
      })
    ).toThrow(/2 etapa\(s\) pendente\(s\): "Slides", "Vídeo"/);
  });

  it("impede marcarComoConcluida com etapas pendentes e preserva estado pendente", () => {
    const trabalho = criarTrabalho({
      etapas: [etapa("Backend", true), etapa("Documentação", false)]
    });

    expect(() => trabalho.marcarComoConcluida()).toThrow(/1 etapa\(s\) pendente\(s\): "Documentação"/);
    expect(trabalho.isConcluida()).toBe(false);
    expect(trabalho.estaPendente()).toBe(true);
    expect(trabalho.getDataConclusao()).toBeUndefined();
  });

  it("rejeita marcarEtapaComoEntregue com índice inválido", () => {
    const trabalho = criarTrabalho({ etapas: [etapa("Única", false)] });

    expect(() => trabalho.marcarEtapaComoEntregue(-1)).toThrow("Índice de etapa inválido.");
    expect(() => trabalho.marcarEtapaComoEntregue(1)).toThrow("Índice de etapa inválido.");
    expect(trabalho.getEtapas()[0].entregue).toBe(false);

    const semEtapas = criarTrabalho({ etapas: [] });
    expect(() => semEtapas.marcarEtapaComoEntregue(0)).toThrow("Índice de etapa inválido.");
  });

  it("herda as validações de campos obrigatórios e datas de AtividadePratica", () => {
    expect(() => criarTrabalho({ titulo: "   " })).toThrow(Error);
    expect(() => criarTrabalho({ dataLimite: new Date("invalida") })).toThrow(Error);
    expect(() =>
      criarTrabalho({
        dataCriacao: CRIACAO,
        dataLimite: emMs(CRIACAO, -MS_DIA)
      })
    ).toThrow(Error);
  });
});

describe("TrabalhoEmGrupo - adicionarEtapa", () => {
  it("adiciona etapa não entregue", () => {
    const trabalho = criarTrabalho({ etapas: [] });
    trabalho.adicionarEtapa("Diagrama UML", "Bruno");
    expect(trabalho.getEtapas()).toEqual([{ titulo: "Diagrama UML", responsavel: "Bruno", entregue: false }]);
  });

  it("rejeita etapa sem título, sem responsável ou em trabalho concluído", () => {
    const trabalho = criarTrabalho({ etapas: [] });
    expect(() => trabalho.adicionarEtapa("  ", "Bruno")).toThrow(Error);
    expect(() => trabalho.adicionarEtapa("Diagrama UML", "")).toThrow(Error);

    const concluido = criarTrabalho({ etapas: [etapa("E1", true)], concluida: true, dataConclusao: AGORA });
    expect(() => concluido.adicionarEtapa("Nova etapa", "Ana")).toThrow(Error);
  });
});
