import base64
import time
from collections import defaultdict

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.analise import Resultado, analisar
from app.config import config
from app.pdf import TAMANHO_MAXIMO, EntradaInvalida, ler_pdf

app = FastAPI(
    title="SmartCV API",
    description=(
        "Recebe um currículo em PDF e a descrição de uma vaga e devolve a nota de compatibilidade, "
        "as palavras-chave que faltam, os alertas de formato para o ATS e sugestões do Claude. Nada é guardado."
    ),
    version="0.3.0",
)

# Permite que o front-end (que roda em outro endereço) chame a API
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.cors_origens,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.exception_handler(EntradaInvalida)
def entrada_invalida(_request: Request, erro: EntradaInvalida):
    return JSONResponse({"detail": str(erro)}, status_code=422)


class Pedido(BaseModel):
    # O PDF vem em base64 dentro do JSON, e não como upload de formulário: o upload do Starlette
    # grava um arquivo temporário no disco acima de 1 MB, e aqui o currículo só passa pela memória
    curriculo: str = Field(max_length=4 * (TAMANHO_MAXIMO // 3 + 1), description="O PDF do currículo, em base64")
    vaga: str = Field(min_length=30, max_length=15_000, description="O texto da vaga")


# Cada análise chama o Claude e custa alguns centavos de dólar: o limite por endereço (IP) segura quem
# mandar análises sem parar. O teto de gasto mensal no console da Anthropic segura o resto.
# shortcut: fica na memória do processo; com vários processos ou servidores, trocar por Redis
ANALISES_POR_JANELA = 10  # escolha do Ryan: 10 análises por hora, uns US$ 0,60 no máximo por IP
JANELA_SEGUNDOS = 60 * 60  # escolha do Ryan: a janela é de uma hora
analises_por_ip: defaultdict[str, list[float]] = defaultdict(list)


def barrar_excesso(ip: str) -> None:
    """Anota a análise do IP; passou do limite, responde 429 até a mais antiga sair da janela."""
    agora = time.monotonic()
    recentes = [t for t in analises_por_ip[ip] if agora - t < JANELA_SEGUNDOS]
    if len(recentes) >= ANALISES_POR_JANELA:
        espera = int(JANELA_SEGUNDOS - (agora - recentes[0])) + 1
        raise HTTPException(
            429,
            f"Você chegou ao limite de análises. Tente de novo em {(espera + 59) // 60} minutos.",
            headers={"Retry-After": str(espera)},
        )
    analises_por_ip[ip] = [*recentes, agora]


@app.post("/analisar", response_model=Resultado, tags=["Análise"])
def analisar_curriculo(pedido: Pedido, request: Request) -> Resultado:
    """Compara o currículo com a vaga. O PDF é lido na memória e descartado no fim do pedido."""
    # O nginx põe o IP de quem acessa no X-Forwarded-For, e o uvicorn (--proxy-headers) passa para cá
    barrar_excesso(request.client.host if request.client else "?")
    try:
        dados = base64.b64decode(pedido.curriculo, validate=True)
    except ValueError:  # base64 quebrado (binascii.Error) ou com caracteres fora do ASCII
        raise EntradaInvalida("O arquivo chegou incompleto. Envie o PDF de novo.") from None
    return analisar(ler_pdf(dados), pedido.vaga)


@app.get("/saude", tags=["Sistema"])
def saude():
    """Usado para conferir se a API está no ar."""
    return {"status": "ok"}
