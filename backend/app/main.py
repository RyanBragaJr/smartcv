import base64

from fastapi import FastAPI, Request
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
        "as palavras-chave que faltam e os alertas de formato para o ATS. Nada é guardado."
    ),
    version="0.2.0",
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


@app.post("/analisar", response_model=Resultado, tags=["Análise"])
def analisar_curriculo(pedido: Pedido) -> Resultado:
    """Compara o currículo com a vaga. O PDF é lido na memória e descartado no fim do pedido."""
    try:
        dados = base64.b64decode(pedido.curriculo, validate=True)
    except ValueError:  # base64 quebrado (binascii.Error) ou com caracteres fora do ASCII
        raise EntradaInvalida("O arquivo chegou incompleto. Envie o PDF de novo.") from None
    return analisar(ler_pdf(dados), pedido.vaga)


@app.get("/saude", tags=["Sistema"])
def saude():
    """Usado para conferir se a API está no ar."""
    return {"status": "ok"}
