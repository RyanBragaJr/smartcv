import { useState, type ChangeEvent, type ClipboardEvent, type SubmitEvent } from "react";

import { MAXIMO_VAGA, analisar, lerPrint, type Resultado } from "./api";
import { PainelResultado } from "./PainelResultado";

export default function App() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [vaga, setVaga] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [lendoPrint, setLendoPrint] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!arquivo) return;
    setAnalisando(true);
    setErro("");
    try {
      setResultado(await analisar(arquivo, vaga));
    } catch (falha) {
      setResultado(null);
      setErro(falha instanceof Error ? falha.message : "Não foi possível analisar. Tente de novo.");
    } finally {
      setAnalisando(false);
    }
  }

  async function usarPrint(imagem: File) {
    setLendoPrint(true);
    setErro("");
    setAviso("Lendo o print da vaga…");
    try {
      const texto = await lerPrint(imagem);
      // Soma ao que já está na caixa: uma vaga comprida pode precisar de dois ou três prints
      setVaga((atual) => (atual.trim() ? `${atual}\n\n${texto}` : texto).slice(0, MAXIMO_VAGA));
      setAviso("Pronto: o texto do print entrou na descrição da vaga. Confira antes de analisar.");
    } catch (falha) {
      setAviso("");
      setErro(falha instanceof Error ? falha.message : "Não consegui ler o print. Cole o texto da vaga.");
    } finally {
      setLendoPrint(false);
    }
  }

  function colar(evento: ClipboardEvent<HTMLTextAreaElement>) {
    const imagem = Array.from(evento.clipboardData.files).find((item) => item.type.startsWith("image/"));
    if (!imagem) return; // texto comum: o navegador cola sozinho
    evento.preventDefault();
    void usarPrint(imagem);
  }

  function escolherPrint(evento: ChangeEvent<HTMLInputElement>) {
    const imagem = evento.target.files?.[0];
    evento.target.value = ""; // deixa escolher o mesmo arquivo de novo
    if (imagem) void usarPrint(imagem);
  }

  return (
    <main className="pagina">
      <header className="marca">
        <img src="/favicon.svg" alt="" width="32" height="32" />
        <span>
          Smart<strong>CV</strong>
        </span>
      </header>

      <h1>Seu currículo passa no filtro da vaga?</h1>
      <p className="chamada">
        Envie o currículo em PDF e cole a descrição da vaga. O SmartCV mostra a nota de compatibilidade, as
        palavras-chave que faltam, o que o robô de triagem (ATS) não consegue ler e o que mudar no texto.
      </p>

      <form className="formulario" onSubmit={enviar}>
        <label className="campo">
          Currículo
          <small>PDF de até 2 MB e 3 páginas</small>
          <input
            type="file"
            accept="application/pdf,.pdf"
            required
            onChange={(evento) => setArquivo(evento.target.files?.[0] ?? null)}
          />
        </label>
        <label className="campo">
          Descrição da vaga
          <small>
            Na página da vaga, aperte Ctrl+A e depois Ctrl+C, e cole tudo aqui com Ctrl+V. Pode vir a página inteira,
            com menus e tudo: o SmartCV acha os requisitos no meio. Um print da vaga também pode ser colado aqui.
          </small>
          <textarea
            required
            minLength={30}
            maxLength={MAXIMO_VAGA}
            rows={8}
            value={vaga}
            onChange={(evento) => setVaga(evento.target.value)}
            onPaste={colar}
          />
        </label>
        <div className="campo">
          <label htmlFor="print-da-vaga">Ou envie um print da vaga</label>
          <small id="dica-print">
            PNG, JPEG ou WebP de até 3 MB. A IA copia o texto do print para a caixa acima, e você confere antes de
            analisar.
          </small>
          <input
            id="print-da-vaga"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-describedby="dica-print"
            disabled={lendoPrint}
            onChange={escolherPrint}
          />
          <small role="status">{aviso}</small>
        </div>
        <button type="submit" className="botao" disabled={analisando || lendoPrint}>
          {analisando ? "Analisando… pode levar até um minuto" : "Analisar currículo"}
        </button>
      </form>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {resultado && <PainelResultado resultado={resultado} />}

      <footer className="rodape">
        O PDF e o print ficam só na memória durante a análise e nada é guardado. O texto do currículo, a vaga e o
        print vão para a IA da Anthropic, só para gerar a nota, as sugestões e o texto da vaga.
      </footer>
    </main>
  );
}
