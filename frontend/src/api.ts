// Comunicação com a API do SmartCV
const URL_API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TAMANHO_MAXIMO = 2 * 1024 * 1024; // o mesmo limite da API

export type Resultado = {
  nota: number;
  encontradas: string[];
  faltando: string[];
  alertas: string[];
  justificativa: string | null; // null quando a análise saiu sem a parte da IA
  sugestoes: string[];
};

/** O PDF vai em base64 dentro do JSON: assim a API recebe tudo na memória, sem gravar arquivo. */
function emBase64(arquivo: File): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(String(leitor.result).split(",")[1] ?? "");
    leitor.onerror = () => rejeitar(new Error("Não consegui ler o arquivo. Escolha o PDF de novo."));
    leitor.readAsDataURL(arquivo);
  });
}

export async function analisar(arquivo: File, vaga: string): Promise<Resultado> {
  if (arquivo.size > TAMANHO_MAXIMO) throw new Error("O PDF passa de 2 MB.");
  const corpo = JSON.stringify({ curriculo: await emBase64(arquivo), vaga });

  let resposta: Response;
  try {
    resposta = await fetch(`${URL_API}/analisar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: corpo,
    });
  } catch {
    throw new Error("Sem conexão com a API. Confira se ela está rodando.");
  }

  const dados: unknown = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    // A API manda a explicação pronta em "detail" quando o problema é no arquivo ou na vaga
    const detalhe = (dados as { detail?: unknown } | null)?.detail;
    throw new Error(typeof detalhe === "string" ? detalhe : "Não foi possível analisar. Tente de novo.");
  }
  return dados as Resultado;
}
