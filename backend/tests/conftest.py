import pytest
from pydantic import SecretStr

from app import main
from app.config import config


@pytest.fixture(autouse=True)
def sem_ia_de_verdade(monkeypatch):
    # Os testes nunca chamam a API da Anthropic (nem gastam), mesmo com a chave no .env
    monkeypatch.setattr(config, "anthropic_api_key", SecretStr(""))
    main.pedidos_recentes.clear()
