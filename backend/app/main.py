import base64
import time
from collections import defaultdict

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.analise import Resultado, analisar
from app.config import config
from app.ia import TAMANHO_MAXIMO_IMAGEM, VagaLida, ler_vaga
from app.pdf import TAMANHO_MAXIMO, EntradaInvalida, ler_pdf

app = FastAPI(
    title="SmartCV API",
    description=(
        "Recebe um currículo em PDF e a descrição de uma vaga e devolve a nota de compatibilidade, "
        "as palavras-chave que faltam, os alertas de formato para o ATS e sugestões do Claude. "
        "Também lê o texto da vaga num print. Nada é guardado."
    ),
    version="0.5.0",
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
    # 30 mil caracteres cabem a página inteira de uma vaga copiada com Ctrl+A, com menus e tudo
    vaga: str = Field(min_length=30, max_length=30_000, description="O texto da vaga")


class PedidoPrint(BaseModel):
    imagem: str = Field(
        max_length=4 * (TAMANHO_MAXIMO_IMAGEM // 3 + 1), description="O print da vaga (PNG, JPEG ou WebP), em base64"
    )


# Cada análise chama o Claude e custa alguns centavos de dólar: o limite por endereço (IP) segura quem
# mandar análises sem parar. O teto de gasto mensal no console da Anthropic segura o resto.
# A leitura de prints tem uma conta separada, com os mesmos números.
# shortcut: fica na memória do processo; com vários processos ou servidores, trocar por Redis
ANALISES_POR_JANELA = 10  # escolha do Ryan: 10 análises por hora, uns US$ 0,60 no máximo por IP
JANELA_SEGUNDOS = 60 * 60  # escolha do Ryan: a janela é de uma hora
pedidos_recentes: defaultdict[str, list[float]] = defaultdict(list)


def barrar_excesso(chave: str) -> None:
    """Anota o pedido da chave; passou do limite, responde 429 até o mais antigo sair da janela."""
    agora = time.monotonic()
    recentes = [t for t in pedidos_recentes[chave] if agora - t < JANELA_SEGUNDOS]
    if len(recentes) >= ANALISES_POR_JANELA:
        espera = int(JANELA_SEGUNDOS - (agora - recentes[0])) + 1
        raise HTTPException(
            429,
            f"Você chegou ao limite desta hora. Tente de novo em {(espera + 59) // 60} minutos.",
            headers={"Retry-After": str(espera)},
        )
    pedidos_recentes[chave] = [*recentes, agora]


def ip_de(request: Request) -> str:
    # O nginx põe o IP de quem acessa no X-Forwarded-For, e o uvicorn (--proxy-headers) passa para cá
    return request.client.host if request.client else "?"


def decodificar(base64_texto: str) -> bytes:
    try:
        return base64.b64decode(base64_texto, validate=True)
    except ValueError:  # base64 quebrado (binascii.Error) ou com caracteres fora do ASCII
        raise EntradaInvalida("O arquivo chegou incompleto. Envie de novo.") from None


@app.post("/analisar", response_model=Resultado, tags=["Análise"])
def analisar_curriculo(pedido: Pedido, request: Request) -> Resultado:
    """Compara o currículo com a vaga. O PDF é lido na memória e descartado no fim do pedido."""
    barrar_excesso(f"analise|{ip_de(request)}")
    return analisar(ler_pdf(decodificar(pedido.curriculo)), pedido.vaga)


@app.post("/ler-vaga", response_model=VagaLida, tags=["Análise"])
def ler_print_da_vaga(pedido: PedidoPrint, request: Request) -> VagaLida:
    """Copia o texto da vaga de um print, para a pessoa conferir e analisar. A imagem também não é guardada."""
    barrar_excesso(f"print|{ip_de(request)}")
    texto = ler_vaga(decodificar(pedido.imagem))
    if texto is None:
        raise HTTPException(503, "Não consegui ler o print agora. Cole o texto da vaga na caixa.")
    if not texto.strip():
        raise EntradaInvalida("Não achei a descrição de uma vaga neste print.")
    return VagaLida(texto=texto)


@app.get("/saude", tags=["Sistema"])
def saude():
    """Usado para conferir se a API está no ar."""
    return {"status": "ok"}
