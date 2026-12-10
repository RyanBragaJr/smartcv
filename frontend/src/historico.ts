// As últimas análises ficam só neste navegador (localStorage): nada vai para o servidor.

export type Analise = { quando: string; nota: number; vaga: string; arquivo: string };

const CHAVE = "smartcv:historico";
const MAXIMO = 5;

export function lerHistorico(): Analise[] {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    if (!Array.isArray(salvo)) return [];
    // Descarta o que não tem a forma certa (um dado antigo ou mexido à mão no navegador)
    return salvo.filter((item) => typeof item?.nota === "number" && typeof item?.vaga === "string");
  } catch {
    return []; // localStorage bloqueado (aba anônima em alguns navegadores) ou com lixo: segue sem histórico
  }
}

/** Põe a análise no topo e devolve a lista nova, com no máximo 5. */
export function guardarAnalise(analise: Analise): Analise[] {
  const lista = [analise, ...lerHistorico()].slice(0, MAXIMO);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // Sem espaço ou bloqueado: a análise aparece na tela, só não fica guardada
  }
  return lista;
}

export function apagarHistorico() {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // nada a apagar
  }
}

/** A primeira linha com texto da vaga, que quase sempre é o título: é por ela que duas análises são da "mesma vaga". */
export function tituloDaVaga(vaga: string) {
  return (vaga.split("\n").find((linha) => linha.trim()) ?? "").trim().slice(0, 80);
}
