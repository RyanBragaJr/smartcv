import { beforeEach, describe, expect, it, vi } from "vitest";

import { faixa } from "./api";
import { apagarHistorico, chaveDaVaga, guardarAnalise, lerHistorico, tituloDaVaga, type Analise } from "./historico";

// Um localStorage de mentira: os testes rodam no Node, que não tem navegador
function armazenamentoFalso() {
  const dados = new Map<string, string>();
  return {
    getItem: (chave: string) => dados.get(chave) ?? null,
    setItem: (chave: string, valor: string) => void dados.set(chave, valor),
    removeItem: (chave: string) => void dados.delete(chave),
  };
}

function analise(nota: number): Analise {
  return { quando: `2026-12-09T10:00:${String(nota).padStart(2, "0")}.000Z`, nota, vaga: "Estágio", arquivo: "cv.pdf", chave: "Python|SQL" };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", armazenamentoFalso());
});

describe("tituloDaVaga", () => {
  it("usa a primeira linha quando ela já é o cargo", () => {
    expect(tituloDaVaga("Desenvolvedor Back-end Júnior\nEmpresa Exemplo")).toBe("Desenvolvedor Back-end Júnior");
  });

  it("pula o menu do site que vem junto no Ctrl+A", () => {
    const pagina = "Pular para o conteúdo principal\nVagas\nNotificações\nEstágio em Dados\nRequisitos: Python";
    expect(tituloDaVaga(pagina)).toBe("Estágio em Dados");
  });

  it("sem linha com cara de cargo, fica a primeira linha", () => {
    expect(tituloDaVaga("\n  Empresa Exemplo  \nRequisitos: Python")).toBe("Empresa Exemplo");
  });

  it("corta título comprido em 80 caracteres", () => {
    expect(tituloDaVaga(`Estágio ${"a".repeat(200)}`)).toHaveLength(80);
  });
});

describe("chaveDaVaga", () => {
  it("é a mesma não importa a ordem nem o que o currículo já tem", () => {
    const antes = chaveDaVaga({ encontradas: ["SQL", "Python"], faltando: ["AWS"] });
    const depois = chaveDaVaga({ encontradas: ["AWS", "SQL"], faltando: ["Python"] }); // o currículo ganhou AWS
    expect(depois).toBe(antes);
  });

  it("muda quando a vaga pede outras palavras-chave", () => {
    expect(chaveDaVaga({ encontradas: ["Python"], faltando: [] })).not.toBe(
      chaveDaVaga({ encontradas: ["Python"], faltando: ["Docker"] }),
    );
  });
});

describe("histórico", () => {
  it("guarda a análise nova no topo e só as 5 últimas", () => {
    for (let nota = 1; nota <= 7; nota++) guardarAnalise(analise(nota));
    expect(lerHistorico().map((item) => item.nota)).toEqual([7, 6, 5, 4, 3]);
  });

  it("ignora o que não tem a forma certa", () => {
    localStorage.setItem("smartcv:historico", "isto não é JSON");
    expect(lerHistorico()).toEqual([]);

    localStorage.setItem("smartcv:historico", JSON.stringify([{ nota: "80" }, null, analise(9)]));
    expect(lerHistorico()).toEqual([analise(9)]);
  });

  it("segue sem histórico quando o navegador bloqueia o localStorage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    });
    expect(lerHistorico()).toEqual([]);
    expect(guardarAnalise(analise(5))).toEqual([analise(5)]); // a análise aparece na tela mesmo sem guardar
  });

  it("apaga tudo", () => {
    guardarAnalise(analise(1));
    apagarHistorico();
    expect(lerHistorico()).toEqual([]);
  });
});

describe("faixa da nota", () => {
  it("muda de cor em 70 e em 40", () => {
    expect([faixa(100), faixa(70), faixa(69), faixa(40), faixa(39), faixa(0)]).toEqual([
      "alta",
      "alta",
      "media",
      "media",
      "baixa",
      "baixa",
    ]);
  });
});
