# API do SmartCV: FastAPI servida pelo uvicorn
FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.12.6 /uv /usr/local/bin/uv

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY app ./app
ENV PATH="/app/.venv/bin:$PATH"

# Roda sem ser root. Não há volume: o SmartCV não guarda nada, o PDF só passa pela memória
RUN useradd --create-home smartcv
USER smartcv

EXPOSE 8000
# Atrás do nginx: --proxy-headers faz o limite de análises por pessoa enxergar o IP de quem acessa
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
