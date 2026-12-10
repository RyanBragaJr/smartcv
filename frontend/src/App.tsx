import { useState, type ChangeEvent, type ClipboardEvent, type DragEvent, type SubmitEvent } from "react";

import { MAXIMO_VAGA, analisar, lerPrint, type Resultado } from "./api";
import { curriculoDeExemplo, vagaDeExemplo } from "./exemplo";
import { apagarHistorico, chaveDaVaga, guardarAnalise, lerHistorico, tituloDaVaga } from "./historico";
import { PainelResultado } from "./PainelResultado";
import { UltimasAnalises } from "./UltimasAnalises";

function IconeDocumento() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" className="icone">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

/** A área do PDF: clicar abre o seletor de arquivo, e dá para arrastar o PDF em cima. */
function CampoCurriculo({ arquivo, aoEscolher }: { arquivo: File | null; aoEscolher: (arquivo: File) => void }) {
  const [arrastando, setArrastando] = useState(false);

  function soltar(evento: DragEvent<HTMLLabelElement>) {
    evento.preventDefault();
    setArrastando(false);
    const escolhido = evento.dataTransfer.files[0];
    if (escolhido) aoEscolher(escolhido);
  }

  return (
    <label
      className={`soltar${arrastando ? " soltar-ativo" : ""}${arquivo ? " soltar-pronto" : ""}`}
      onDragOver={(evento) => {
        evento.preventDefault();
        setArrastando(true);
      }}
      onDragLeave={() => setArrastando(false)}
      onDrop={soltar}
    >
      <input
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(evento) => {
          const escolhido = evento.target.files?.[0];
          if (escolhido) aoEscolher(escolhido);
        }}
      />
      <IconeDocumento />
      {arquivo ? (
        <>
          <strong>{arquivo.name}</strong>
          <span>Clique para trocar de arquivo</span>
        </>
      ) : (
        <>
          <strong>Arraste o PDF aqui ou clique para escolher</strong>
          <span>Até 2 MB e 3 páginas</span>
        </>
      )}
    </label>
  );
}

export default function App() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [vaga, setVaga] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [lendoPrint, setLendoPrint] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [notaAnterior, setNotaAnterior] = useState<number | null>(null);
  const [historico, setHistorico] = useState(lerHistorico);

  async function rodarAnalise(curriculo: File, textoDaVaga: string) {
    setAnalisando(true);
    setErro("");
    try {
      const novo = await analisar(curriculo, textoDaVaga);
      const chave = chaveDaVaga(novo);
      // Procura a anterior antes de guardar a nova, senão a "anterior" seria ela mesma
      setNotaAnterior(lerHistorico().find((item) => item.chave === chave)?.nota ?? null);
      setHistorico(
        guardarAnalise({
          quando: new Date().toISOString(),
          nota: novo.nota,
          vaga: tituloDaVaga(textoDaVaga),
          arquivo: curriculo.name,
          chave,
        }),
      );
      setResultado(novo);
    } catch (falha) {
      setResultado(null);
      setErro(falha instanceof Error ? falha.message : "Não foi possível analisar. Tente de novo.");
    } finally {
      setAnalisando(false);
    }
  }

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    // O campo do PDF fica escondido atrás da área de arrastar, então o "required" do navegador não serve aqui
    if (!arquivo) {
      setErro("Escolha o PDF do currículo no passo 1.");
      return;
    }
    void rodarAnalise(arquivo, vaga);
  }

  async function usarExemplo() {
    setErro("");
    try {
      const curriculo = await curriculoDeExemplo();
      const texto = vagaDeExemplo();
      setArquivo(curriculo);
      setVaga(texto);
      await rodarAnalise(curriculo, texto);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não consegui carregar o exemplo.");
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
      setAviso("Pronto: o texto do print entrou na caixa. Confira antes de analisar.");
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

  const ocupado = analisando || lendoPrint;

  return (
    <main className="pagina">
      <header className="marca">
        <img src="/favicon.svg" alt="" width="32" height="32" />
        <span>
          Smart<strong>CV</strong>
        </span>
      </header>

      <section className="abertura so-na-tela">
        <h1>Seu currículo passa no filtro da vaga?</h1>
        <p className="chamada">
          Muitas empresas usam um robô (o ATS) para separar currículos antes de alguém ler. O SmartCV compara o seu
          com a vaga e mostra o que ajustar.
        </p>
        <ol className="passos">
          <li>Envie o currículo</li>
          <li>Cole a vaga</li>
          <li>Veja o que ajustar</li>
        </ol>
      </section>

      <form className="cartao formulario so-na-tela" onSubmit={enviar}>
        <div className="formulario-topo">
          <h2>Nova análise</h2>
          <button type="button" className="botao-link" onClick={usarExemplo} disabled={ocupado}>
            Testar com um exemplo
          </button>
        </div>

        <div className="etapa">
          <h3>
            <span className="numero">1</span> Seu currículo
          </h3>
          <CampoCurriculo arquivo={arquivo} aoEscolher={setArquivo} />
        </div>

        <div className="etapa">
          <h3>
            <label htmlFor="vaga">
              <span className="numero">2</span> A descrição da vaga
            </label>
          </h3>
          <p className="dica" id="dica-vaga">
            Na página da vaga, aperte <kbd>Ctrl</kbd>+<kbd>A</kbd> e depois <kbd>Ctrl</kbd>+<kbd>C</kbd>, e cole aqui
            com <kbd>Ctrl</kbd>+<kbd>V</kbd>. Pode vir a página inteira: o SmartCV acha os requisitos no meio.
          </p>
          <textarea
            id="vaga"
            required
            minLength={30}
            maxLength={MAXIMO_VAGA}
            rows={7}
            placeholder="Cole aqui o texto da vaga, ou um print dela"
            aria-describedby="dica-vaga"
            value={vaga}
            onChange={(evento) => setVaga(evento.target.value)}
            onPaste={colar}
          />
          <div className="linha-print">
            <label className="botao-secundario">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={lendoPrint}
                onChange={escolherPrint}
              />
              Enviar um print da vaga
            </label>
            <small role="status">{aviso || "PNG, JPEG ou WebP de até 3 MB. A IA copia o texto para a caixa."}</small>
          </div>
        </div>

        <button type="submit" className="botao" disabled={ocupado}>
          {analisando ? "Analisando…" : "Analisar currículo"}
        </button>
        {analisando && (
          <div className="carregando" role="status">
            <span className="carregando-barra" aria-hidden="true" />
            Leva de 20 a 60 segundos: a IA está lendo o currículo e a vaga.
          </div>
        )}
      </form>

      {erro && (
        <p className="erro so-na-tela" role="alert">
          {erro}
        </p>
      )}
      {resultado && <PainelResultado resultado={resultado} notaAnterior={notaAnterior} />}
      <UltimasAnalises
        itens={historico}
        aoApagar={() => {
          apagarHistorico();
          setHistorico([]);
        }}
      />

      <footer className="rodape so-na-tela">
        O PDF e o print ficam só na memória durante a análise, e o servidor não guarda nada (o histórico fica só
        neste navegador). O texto do currículo, sem nome, links, e-mail e telefone, a vaga e o print vão para a IA da Anthropic,
        só para gerar a nota, as sugestões e o texto da vaga.
      </footer>
    </main>
  );
}
