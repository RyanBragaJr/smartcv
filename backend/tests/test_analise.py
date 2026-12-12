import base64
from datetime import date

from fastapi.testclient import TestClient

from app import analise, main
from app.analise import alertas_de_formato, analisar, ler_data, normalizar, palavras_chave
from app.ia import Avaliacao
from app.main import app
from app.pdf import Pdf
from app.vocabulario import ESTUDO, TERMOS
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


def test_acha_termos_de_seguranca():
    texto = "Cibersegurança, pentests, OWASP Top 10, ISO/IEC 27001:2022, redes TCP/IP e resposta à incidentes"
    assert achar(texto) == {
        "Segurança da informação",
        "Pentest",
        "OWASP",
        "ISO 27001",
        "Redes de computadores",
        "Resposta a incidentes",
    }


def test_termos_de_seguranca_nao_acham_palavras_comuns():
    # Cada pedaço parece um termo de segurança, mas não é: nenhum pode virar palavra-chave
    texto = "Faço networking nas redes sociais, sou sócio do clube, guardo IDs e IPs, CEP 27001-120, segurança do trabalho"
    assert achar(texto) == set()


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
    assert resultado["estudar"] == {"AWS": ESTUDO["AWS"]}  # só o que falta ganha link
    assert resultado["alertas"] == []
    assert 0 <= resultado["nota"] <= 100
    assert resultado["justificativa"] is None  # sem chave nos testes, a análise sai sem a IA
    assert resultado["sugestoes"] == []


def test_todo_link_de_estudo_e_de_um_termo_conhecido():
    # Um nome escrito diferente do TERMOS ("Golang" x "Go") nunca acharia o link
    assert set(ESTUDO) <= set(TERMOS)
    assert all(link.startswith("https://") for link in ESTUDO.values())


def test_nota_da_ia_entra_com_peso_e_sugestoes_vao_ate_cinco(monkeypatch):
    sete = [f"Sugestão {n}" for n in range(1, 8)]
    avaliacao = Avaliacao(nota=100, justificativa="Ótima.", sugestoes=sete, prazo="2026-12-20")
    monkeypatch.setattr(analise, "avaliar", lambda *_: avaliacao)
    texto = "\n".join(CURRICULO_COMPLETO)
    resultado = analisar(Pdf(texto, 1, duas_colunas=False), VAGA)
    assert resultado.nota == 88  # 5 de 6 palavras-chave (83) com 30% de peso para o 100 da IA
    assert resultado.justificativa == "Ótima."
    assert resultado.sugestoes == sete[:5]
    assert resultado.prazo == date(2026, 12, 20)


def test_prazo_em_formato_torto_vira_none():
    # A IA às vezes escreve a data como na vaga: melhor sem prazo do que com um prazo errado
    assert ler_data("20/12/2026") is None
    assert ler_data(None) is None
    assert ler_data("2026-12-20") == date(2026, 12, 20)


def test_pdf_sem_texto_nem_chama_a_ia(monkeypatch):
    def nao_chame(*_):
        raise AssertionError("chamou a IA com um PDF sem texto")

    monkeypatch.setattr(analise, "avaliar", nao_chame)
    assert analisar(Pdf("", 1, duas_colunas=False), VAGA).justificativa is None


def test_limite_de_analises_por_ip(monkeypatch):
    monkeypatch.setattr(main, "ANALISES_POR_JANELA", 2)
    assert enviar(b"GIF89a").status_code == 422  # pedido recusado também conta: o PDF foi lido
    assert enviar(b"GIF89a").status_code == 422
    resposta = enviar(b"GIF89a")
    assert resposta.status_code == 429
    assert int(resposta.headers["Retry-After"]) > 0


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
