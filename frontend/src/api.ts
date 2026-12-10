// Comunicação com a API do SmartCV
const URL_API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TAMANHO_MAXIMO = 2 * 1024 * 1024; // os mesmos limites da API
const TAMANHO_MAXIMO_PRINT = 3 * 1024 * 1024;
export const MAXIMO_VAGA = 30_000;

export type Resultado = {
  nota: number;
  encontradas: string[];
  faltando: string[];
  alertas: string[];
  justificativa: string | null; // null quando a análise saiu sem a parte da IA
  sugestoes: string[];
  prazo: string | null; // AAAA-MM-DD, quando a vaga diz até quando aceita inscrições
  estudar: Record<string, string>; // palavra-chave que falta -> material gratuito para aprender
};

/** A cor da nota: teal de 70 para cima, amarelo de 40 a 69, vermelho abaixo. */
export function faixa(nota: number): "alta" | "media" | "baixa" {
  if (nota >= 70) return "alta";
  if (nota >= 40) return "media";
  return "baixa";
}

/** O arquivo vai em base64 dentro do JSON: assim a API recebe tudo na memória, sem gravar arquivo. */
function emBase64(arquivo: File): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(String(leitor.result).split(",")[1] ?? "");
    leitor.onerror = () => rejeitar(new Error("Não consegui ler o arquivo. Escolha de novo."));
    leitor.readAsDataURL(arquivo);
  });
}

async function postar<T>(caminho: string, corpo: object): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${URL_API}${caminho}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error("Sem conexão com a API. Confira se ela está rodando.");
  }

  const dados: unknown = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    // A API manda a explicação pronta em "detail" quando o problema é no arquivo, na vaga ou no limite
    const detalhe = (dados as { detail?: unknown } | null)?.detail;
    throw new Error(typeof detalhe === "string" ? detalhe : "Não foi possível concluir. Tente de novo.");
  }
  return dados as T;
}

export async function analisar(arquivo: File, vaga: string): Promise<Resultado> {
  if (arquivo.size > TAMANHO_MAXIMO) throw new Error("O PDF passa de 2 MB.");
  return postar<Resultado>("/analisar", { curriculo: await emBase64(arquivo), vaga });
}

/** O texto da vaga que a IA copiou do print. */
export async function lerPrint(imagem: File): Promise<string> {
  if (imagem.size > TAMANHO_MAXIMO_PRINT) throw new Error("O print passa de 3 MB. Recorte só a parte da vaga.");
  const { texto } = await postar<{ texto: string }>("/ler-vaga", { imagem: await emBase64(imagem) });
  return texto;
}
