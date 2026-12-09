"""Roda uma análise com o Claude de verdade (gasta alguns centavos de dólar). O pytest nunca chama a API.

Na pasta backend, com a SMARTCV_ANTHROPIC_API_KEY no .env:
    uv run python -m scripts.testar_ia                          (currículo e vaga fictícios)
    uv run python -m scripts.testar_ia curriculo.pdf vaga.txt   (os seus)
"""

import logging
import sys
from pathlib import Path

from app.analise import analisar
from app.config import config
from app.pdf import ler_pdf
from tests.pdf_ficticio import CURRICULO_COMPLETO, criar_pdf, uma_coluna
from tests.test_analise import VAGA


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")  # mostra os tokens gastos
    if not config.anthropic_api_key.get_secret_value():
        sys.exit("Falta a SMARTCV_ANTHROPIC_API_KEY no backend/.env.")
    if len(sys.argv) == 3:
        pdf, vaga = Path(sys.argv[1]).read_bytes(), Path(sys.argv[2]).read_text(encoding="utf-8")
    else:
        pdf, vaga = criar_pdf([uma_coluna(CURRICULO_COMPLETO)]), VAGA
    resultado = analisar(ler_pdf(pdf), vaga)
    print(resultado.model_dump_json(indent=2))
    if resultado.justificativa is None:
        sys.exit("A IA não respondeu: veja o aviso acima.")


if __name__ == "__main__":
    main()
