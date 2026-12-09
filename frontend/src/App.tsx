import { useState, type SubmitEvent } from "react";

import { analisar, type Resultado } from "./api";
import { PainelResultado } from "./PainelResultado";

export default function App() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [vaga, setVaga] = useState("");
  const [analisando, setAnalisando] = useState(false);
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
          <small>Cole o texto inteiro, com os requisitos</small>
          <textarea
            required
            minLength={30}
            maxLength={15000}
            rows={8}
            value={vaga}
            onChange={(evento) => setVaga(evento.target.value)}
          />
        </label>
        <button type="submit" className="botao" disabled={analisando}>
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
        O PDF fica só na memória durante a análise e nada é guardado. O texto do currículo e da vaga vai para a IA
        da Anthropic, só para gerar a nota e as sugestões.
      </footer>
    </main>
  );
}
