import { faixa } from "./api";
import type { Analise } from "./historico";

function quando(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** A lista das últimas análises guardadas neste navegador, com o botão para apagar. */
export function UltimasAnalises({ itens, aoApagar }: { itens: Analise[]; aoApagar: () => void }) {
  if (itens.length === 0) return null;
  return (
    <section className="cartao so-na-tela" aria-labelledby="titulo-historico">
      <div className="cartao-topo">
        <h2 id="titulo-historico">Suas últimas análises</h2>
        <button type="button" className="botao-link" onClick={aoApagar}>
          Apagar histórico
        </button>
      </div>
      <ol className="historico">
        {itens.map((item) => (
          <li key={item.quando}>
            <span className={`historico-nota nota-${faixa(item.nota)}`}>{item.nota}</span>
            <span className="historico-texto">
              <strong>{item.vaga || "Vaga sem título"}</strong>
              <small>
                {item.arquivo} · {quando(item.quando)}
              </small>
            </span>
          </li>
        ))}
      </ol>
      <p className="dica">Fica guardado só neste navegador, para você comparar a nota depois de ajustar o currículo.</p>
    </section>
  );
}
