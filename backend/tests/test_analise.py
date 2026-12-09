import base64

from fastapi.testclient import TestClient

from app.analise import alertas_de_formato, normalizar, palavras_chave
from app.main import app
from app.pdf import Pdf
from tests.pdf_ficticio import CURRICULO_COMPLETO, criar_pdf, uma_coluna

VAGA = """Estágio em Desenvolvimento.
Requisitos: Python, SQL, Git e Docker. Desejável: AWS e inglês intermediário."""


def achar(texto: str) -> set[str]:
    return set(palavras_chave(normalizar(texto)))


def test_so_acha_palavra_inteira():
    assert achar("Experiência com JavaScript e MySQL") == {"JavaScript", "MySQL"}


def test_acha_variacoes_sem_ligar_para_acento_e_maiuscula():
    assert achar("NODE, PowerBI, ingles avançado e k8s") == {"Node.js", "Power BI", "Inglês", "Kubernetes"}


def test_acha_termos_com_simbolos():
    assert achar("C#, C++, .NET e CI/CD") == {"C#", "C++", ".NET", "CI/CD"}


def test_curriculo_completo_nao_tem_alertas():
    texto = normalizar("\n".join(CURRICULO_COMPLETO))
    assert alertas_de_formato(Pdf(texto, 1, duas_colunas=False), texto) == []


def test_avisa_o_que_falta():
    texto = normalizar("Maria Exemplo, desenvolvedora. " * 10)  # sem seções, e-mail nem datas
    alertas = alertas_de_formato(Pdf(texto, 1, duas_colunas=True), texto)
    assert len(alertas) == 6
    assert "duas colunas" in alertas[0]


def test_pdf_sem_texto_da_um_alerta_so():
    alertas = alertas_de_formato(Pdf("", 1, duas_colunas=False), "")
    assert len(alertas) == 1
    assert "imagem" in alertas[0]


def enviar(curriculo: bytes, vaga: str = VAGA):
    with TestClient(app) as cliente:
        return cliente.post("/analisar", json={"curriculo": base64.b64encode(curriculo).decode(), "vaga": vaga})


def test_analisa_um_curriculo():
    resposta = enviar(criar_pdf([uma_coluna(CURRICULO_COMPLETO)]))
    assert resposta.status_code == 200, resposta.text
    resultado = resposta.json()
    assert resultado["encontradas"] == ["Python", "SQL", "Docker", "Git", "Inglês"]
    assert resultado["faltando"] == ["AWS"]
    assert resultado["alertas"] == []
    assert 0 <= resultado["nota"] <= 100


def test_api_recusa_o_que_nao_e_pdf():
    resposta = enviar(b"GIF89a uma imagem")
    assert resposta.status_code == 422
    assert resposta.json()["detail"] == "O arquivo não é um PDF."


def test_api_recusa_vaga_sem_palavras_chave():
    resposta = enviar(criar_pdf([uma_coluna(CURRICULO_COMPLETO)]), vaga="Vaga para pessoa animada e pontual " * 2)
    assert resposta.status_code == 422
    assert "palavras-chave" in resposta.json()["detail"]


def test_api_recusa_base64_quebrado():
    with TestClient(app) as cliente:
        resposta = cliente.post("/analisar", json={"curriculo": "não é base64!", "vaga": VAGA})
    assert resposta.status_code == 422
    assert "incompleto" in resposta.json()["detail"]
