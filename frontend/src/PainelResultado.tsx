import { useEffect, useRef, useState, type CSSProperties } from "react";

import { faixa, type Resultado } from "./api";

const DIAS_URGENTE = 7; // a partir daqui o aviso de prazo fica amarelo
const DIA = 86_400_000;

const FAIXAS = {
  alta: "Boa chance de passar no filtro",
  media: "Dá para melhorar",
  baixa: "Precisa de ajustes antes de enviar",
};


/** "Docker, AWS e Scrum", do jeito que se fala. */
function emLista(itens: string[]) {
  return new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(itens);
}

/** O anel da nota: o arco cresce até a nota quando o resultado aparece. */
function Medidor({ nota }: { nota: number }) {
  const raio = 52;
  const volta = 2 * Math.PI * raio;
  const estilo = { "--volta": volta } as CSSProperties;
  return (
    <div className={`medidor nota-${faixa(nota)}`} role="img" aria-label={`Nota ${nota} de 100`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="medidor-trilho" cx="60" cy="60" r={raio} />
        <circle
          className="medidor-arco"
          cx="60"
          cy="60"
          r={raio}
          style={estilo}
          strokeDasharray={volta}
          strokeDashoffset={volta * (1 - nota / 100)}
        />
      </svg>
      <span aria-hidden="true">
        <strong>{nota}</strong>
        de 100
      </span>
    </div>
  );
}

function meiaNoite() {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return hoje;
}

/** Quando falta algo no currículo, o prazo da vaga mostra quanto tempo dá para correr atrás. */
function AvisoPrazo({ prazo, faltando }: { prazo: string; faltando: string[] }) {
  // O inicializador roda uma vez só: a conta de dias não muda a cada render
  const [hoje] = useState(meiaNoite);
  const [ano, mes, dia] = prazo.split("-").map(Number);
  const data = new Date(ano, mes - 1, dia); // data local: "2026-12-20" sozinho viraria meia-noite em UTC
  const dias = Math.round((data.getTime() - hoje.getTime()) / DIA);
  const quando = data.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });

  if (dias < 0) {
    return (
      <div className="cartao prazo prazo-fechado">
        <strong>As inscrições desta vaga fecharam em {quando}.</strong>
        <p>Guarde as sugestões para a próxima vaga parecida.</p>
      </div>
    );
  }

  const falta = dias === 0 ? "fecha hoje" : dias === 1 ? "fecha amanhã" : `fecha em ${dias} dias`;
  const lista = faltando.length > 3 ? `${faltando.slice(0, 3).join(", ")} e mais ${faltando.length - 3}` : emLista(faltando);
  return (
    <div className={`cartao prazo${dias <= DIAS_URGENTE ? " prazo-urgente" : ""}`}>
      <strong>
        A vaga {falta} ({quando})
      </strong>
      <p>
        {faltando.length > 0
          ? `Use esse tempo para estudar ${lista} e incluir no currículo o que você aprender.`
          : "O currículo já tem todas as palavras-chave da vaga: dá para se candidatar já."}
      </p>
    </div>
  );
}

type PropsEtiquetas = { titulo: string; itens: string[]; tipo: "faltando" | "encontradas"; links?: Record<string, string> };

function Etiquetas({ titulo, itens, tipo, links = {} }: PropsEtiquetas) {
  if (itens.length === 0) return null;
  return (
    <div className="grupo-etiquetas">
      <h4>{titulo}</h4>
      <ul className={`etiquetas etiquetas-${tipo}`}>
        {itens.map((item) => (
          <li key={item}>
            {links[item] ? (
              <a href={links[item]} target="_blank" rel="noopener noreferrer">
                {item}
                <span className="sr-only"> (material gratuito para estudar, abre em outra aba)</span>
                <span aria-hidden="true"> ↗</span>
              </a>
            ) : (
              item
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** O texto que vai para a área de transferência: as sugestões e o que estudar, para colar no Docs. */
function textoParaCopiar({ sugestoes, faltando, estudar }: Resultado) {
  const linhas = ["O que mudar no currículo (SmartCV)", ...sugestoes.map((sugestao, i) => `${i + 1}. ${sugestao}`)];
  if (faltando.length > 0) linhas.push("", `Palavras-chave que faltam: ${emLista(faltando)}`);
  for (const [termo, link] of Object.entries(estudar)) linhas.push(`- ${termo}: ${link}`);
  return linhas.join("\n");
}

function BotaoCopiar({ texto }: { texto: string }) {
  const [estado, setEstado] = useState<"" | "copiado" | "falhou">("");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("copiado");
    } catch {
      setEstado("falhou"); // o navegador só deixa copiar em https ou no próprio computador
    }
    setTimeout(() => setEstado(""), 2500);
  }

  return (
    <button type="button" className="botao-secundario so-na-tela" onClick={copiar} aria-live="polite">
      {estado === "copiado" ? "Copiado!" : estado === "falhou" ? "Não deu para copiar" : "Copiar sugestões"}
    </button>
  );
}

/** "Subiu 7 pontos" desde a última análise da mesma vaga: dá para ver o ajuste no currículo funcionando. */
function Evolucao({ nota, anterior }: { nota: number; anterior: number }) {
  const diferenca = nota - anterior;
  if (diferenca === 0) return <p className="evolucao">Mesma nota da última análise desta vaga.</p>;
  const pontos = Math.abs(diferenca) === 1 ? "1 ponto" : `${Math.abs(diferenca)} pontos`;
  return (
    <p className={`evolucao ${diferenca > 0 ? "evolucao-subiu" : "evolucao-caiu"}`}>
      {diferenca > 0 ? `Subiu ${pontos}` : `Caiu ${pontos}`} desde a última análise desta vaga (era {anterior}).
    </p>
  );
}

/** A nota, a opinião da IA, o prazo, as palavras-chave, as sugestões e o formato, cada um no seu cartão. */
export function PainelResultado({ resultado, notaAnterior }: { resultado: Resultado; notaAnterior: number | null }) {
  const { nota, encontradas, faltando, alertas, justificativa, sugestoes, prazo, estudar } = resultado;
  const total = encontradas.length + faltando.length;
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

      {/* key: um resultado novo monta o medidor de novo, e o arco anima outra vez */}
      <div className="cartao destaque-nota" key={`${nota}-${justificativa}`}>
        <Medidor nota={nota} />
        <div>
          <p className={`faixa faixa-${faixa(nota)}`}>{FAIXAS[faixa(nota)]}</p>
          <p className="justificativa">
            {justificativa ?? "Análise sem a IA: a nota veio só das palavras-chave e do formato do currículo."}
          </p>
          {notaAnterior !== null && <Evolucao nota={nota} anterior={notaAnterior} />}
        </div>
      </div>

      {prazo && <AvisoPrazo prazo={prazo} faltando={faltando} />}

      <div className="cartao">
        <h3>Palavras-chave da vaga</h3>
        <div className="cobertura">
          <div className="cobertura-barra" aria-hidden="true">
            <span style={{ width: `${total ? (encontradas.length / total) * 100 : 0}%` }} />
          </div>
          <p>
            O currículo tem <strong>{encontradas.length}</strong> de {total}
          </p>
        </div>
        <Etiquetas titulo="Faltam no currículo" itens={faltando} tipo="faltando" links={estudar} />
        {Object.keys(estudar).length > 0 && (
          <p className="dica">As palavras com ↗ levam a um material gratuito e oficial para estudar.</p>
        )}
        <Etiquetas titulo="Já estão no currículo" itens={encontradas} tipo="encontradas" />
      </div>

      {sugestoes.length > 0 && (
        <div className="cartao">
          <div className="cartao-topo">
            <h3>O que mudar no currículo</h3>
            <BotaoCopiar texto={textoParaCopiar(resultado)} />
          </div>
          <ol className="sugestoes">
            {sugestoes.map((sugestao) => (
              <li key={sugestao}>{sugestao}</li>
            ))}
          </ol>
        </div>
      )}

      <div className="cartao">
        <h3>Formato para o ATS</h3>
        {alertas.length > 0 ? (
          <ul className="alertas">
            {alertas.map((alerta) => (
              <li key={alerta}>{alerta}</li>
            ))}
          </ul>
        ) : (
          <p className="tudo-certo">Nenhum problema de formato: o ATS consegue ler o currículo inteiro.</p>
        )}
      </div>

      {/* A janela de impressão do navegador já tem a opção "Salvar como PDF": não precisa de biblioteca */}
      <button type="button" className="botao-secundario so-na-tela salvar" onClick={() => window.print()}>
        Salvar em PDF ou imprimir
      </button>
    </section>
  );
}
