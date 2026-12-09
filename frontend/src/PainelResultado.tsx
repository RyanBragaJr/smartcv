import { useEffect, useRef } from "react";

import type { Resultado } from "./api";

function faixa(nota: number) {
  if (nota >= 70) return "alta";
  if (nota >= 40) return "media";
  return "baixa";
}

function Etiquetas({ titulo, itens, tipo }: { titulo: string; itens: string[]; tipo: "faltando" | "encontradas" }) {
  if (itens.length === 0) return null;
  return (
    <>
      <h3>{titulo}</h3>
      <ul className={`etiquetas etiquetas-${tipo}`}>
        {itens.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </>
  );
}

/** A nota, a opinião da IA, as palavras-chave e os alertas. O acabamento vem na etapa 4. */
export function PainelResultado({ resultado }: { resultado: Resultado }) {
  const { nota, encontradas, faltando, alertas, justificativa, sugestoes } = resultado;
  const secao = useRef<HTMLElement>(null);

  // Leva o foco (e a tela) para o resultado novo, para quem usa leitor de tela e no celular
  useEffect(() => {
    const semAnimacao = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    secao.current?.focus({ preventScroll: true });
    secao.current?.scrollIntoView({ behavior: semAnimacao ? "auto" : "smooth", block: "start" });
  }, [resultado]);

  return (
    <section className="resultado" ref={secao} tabIndex={-1} aria-labelledby="titulo-resultado">
      <h2 id="titulo-resultado" className="sr-only">
        Resultado da análise
      </h2>
      <p className={`nota nota-${faixa(nota)}`}>
        <strong>{nota}</strong> <span>de 100</span>
      </p>
      <p>{justificativa ?? "A IA não respondeu desta vez: a nota veio só das palavras-chave e do formato."}</p>
      <p className="resumo">
        O currículo tem {encontradas.length} de {encontradas.length + faltando.length} palavras-chave da vaga.
      </p>

      <Etiquetas titulo="Faltam no currículo" itens={faltando} tipo="faltando" />
      <Etiquetas titulo="Já estão no currículo" itens={encontradas} tipo="encontradas" />

      {sugestoes.length > 0 && (
        <>
          <h3>O que mudar no currículo</h3>
          <ol className="sugestoes">
            {sugestoes.map((sugestao) => (
              <li key={sugestao}>{sugestao}</li>
            ))}
          </ol>
        </>
      )}

      <h3>Formato para o ATS</h3>
      {alertas.length > 0 ? (
        <ul className="alertas">
          {alertas.map((alerta) => (
            <li key={alerta}>{alerta}</li>
          ))}
        </ul>
      ) : (
        <p className="resumo">Nenhum problema de formato encontrado.</p>
      )}
    </section>
  );
}
