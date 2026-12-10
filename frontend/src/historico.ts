// As últimas análises ficam só neste navegador (localStorage): nada vai para o servidor.

// vaga: o título para mostrar. chave: as palavras-chave da vaga, que dizem se duas análises são da mesma vaga.
export type Analise = { quando: string; nota: number; vaga: string; arquivo: string; chave: string };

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

// Palavras de cargo. "Vaga" fica de fora: o menu do LinkedIn tem uma linha "Vagas".
const CARGO = /est[aá]gi|desenvolvedor|developer|analista|engenheir|engineer|programador|trainee|j[uú]nior|t[eé]cnic|assistente/i;

/** O título para mostrar na lista: com Ctrl+A a primeira linha costuma ser o menu do site, então prefere a
 *  primeira linha com cara de cargo (duas palavras ou mais); se nenhuma tiver, fica a primeira linha. */
export function tituloDaVaga(vaga: string) {
  const linhas = vaga.split("\n").map((linha) => linha.trim()).filter(Boolean);
  const cargo = linhas.find((linha) => CARGO.test(linha) && linha.split(/\s+/).length >= 2);
  return (cargo ?? linhas[0] ?? "").slice(0, 80);
}

/**
 * O que identifica a vaga: as palavras-chave dela, achadas ou não no currículo. Com Ctrl+A a primeira linha
 * costuma ser o menu do site, igual em toda vaga; as palavras-chave não mudam com o lixo em volta.
 * shortcut: duas vagas diferentes com exatamente as mesmas palavras-chave contam como a mesma.
 */
export function chaveDaVaga({ encontradas, faltando }: { encontradas: string[]; faltando: string[] }) {
  return [...encontradas, ...faltando].sort().join("|");
}
