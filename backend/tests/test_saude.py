from fastapi.testclient import TestClient

from app.main import app


def test_api_no_ar():
    with TestClient(app) as cliente:
        resposta = cliente.get("/saude")
    assert resposta.status_code == 200
    assert resposta.json() == {"status": "ok"}
