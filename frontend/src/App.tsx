import { useEffect, useState } from "react";

const URL_API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

type EstadoApi = "conferindo" | "no-ar" | "fora";

const TEXTO_DO_ESTADO: Record<EstadoApi, string> = {
  conferindo: "Conferindo a API…",
  "no-ar": "API no ar",
  fora: "API fora do ar",
};

export default function App() {
  const [estado, setEstado] = useState<EstadoApi>("conferindo");

  // Etapa 1: só confere que o site enxerga a API. O envio do currículo chega na etapa 2
  useEffect(() => {
    // Sem resposta em 5 s conta como fora do ar (o nginx sozinho esperaria 60 s)
    fetch(`${URL_API}/saude`, { signal: AbortSignal.timeout(5000) })
      .then((resposta) => setEstado(resposta.ok ? "no-ar" : "fora"))
      .catch(() => setEstado("fora"));
  }, []);

  return (
    <main className="pagina">
      <header className="marca">
        <img src="/favicon.svg" alt="" width="32" height="32" />
        <span>
          Smart<strong>CV</strong>
        </span>
      </header>

      <h1>Seu currículo passa no filtro da vaga?</h1>
      <p className="chamada">Envie o currículo em PDF e cole a descrição da vaga. O SmartCV mostra:</p>
      <ul className="lista">
        <li>uma nota de 0 a 100 de compatibilidade, com o porquê;</li>
        <li>as palavras-chave da vaga que o currículo tem e as que faltam;</li>
        <li>o que o robô de triagem (ATS) não consegue ler, como texto em duas colunas;</li>
        <li>sugestões para reescrever trechos, sem inventar experiência.</li>
      </ul>

      <p className={`estado estado-${estado}`} role="status">
        {TEXTO_DO_ESTADO[estado]}
      </p>

      <footer className="rodape">O PDF fica só na memória durante a análise. Nada é guardado.</footer>
    </main>
  );
}
