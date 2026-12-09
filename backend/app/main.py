from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import config

app = FastAPI(
    title="SmartCV API",
    description=(
        "Recebe um currículo em PDF e a descrição de uma vaga e devolve a nota de compatibilidade, "
        "as palavras-chave que faltam e os alertas de formato para o ATS. Nada é guardado."
    ),
    version="0.1.0",
)

# Permite que o front-end (que roda em outro endereço) chame a API
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.cors_origens,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/saude", tags=["Sistema"])
def saude():
    """Usado para conferir se a API está no ar."""
    return {"status": "ok"}
