"""Monta PDFs mínimos na memória para os testes, com currículos inventados (nunca um de verdade)."""

Texto = tuple[int, int, str]  # (x, y, texto), em pontos a partir do canto de baixo à esquerda

LARGURA, ALTURA = 595, 842  # folha A4


def _escapar(texto: str) -> bytes:
    return texto.encode("cp1252").replace(b"\\", b"\\\\").replace(b"(", b"\\(").replace(b")", b"\\)")


def criar_pdf(paginas: list[list[Texto]]) -> bytes:
    """Um PDF com fonte Helvetica e cada texto na posição pedida; uma lista vazia vira página sem texto."""
    fonte = 3 + 2 * len(paginas)
    filhas = " ".join(f"{3 + 2 * i} 0 R" for i in range(len(paginas)))
    objetos = [b"<< /Type /Catalog /Pages 2 0 R >>", f"<< /Type /Pages /Kids [{filhas}] /Count {len(paginas)} >>".encode()]
    for i, textos in enumerate(paginas):
        conteudo = b"".join(b"BT /F1 10 Tf %d %d Td (%s) Tj ET\n" % (x, y, _escapar(t)) for x, y, t in textos)
        objetos.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {LARGURA} {ALTURA}] "
            f"/Resources << /Font << /F1 {fonte} 0 R >> >> /Contents {4 + 2 * i} 0 R >>".encode()
        )
        objetos.append(b"<< /Length %d >>\nstream\n%s\nendstream" % (len(conteudo), conteudo))
    objetos.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")

    saida = bytearray(b"%PDF-1.4\n")
    posicoes = []
    for numero, corpo in enumerate(objetos, start=1):
        posicoes.append(len(saida))
        saida += b"%d 0 obj\n%s\nendobj\n" % (numero, corpo)
    inicio_xref = len(saida)
    saida += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objetos) + 1)
    saida += b"".join(b"%010d 00000 n \n" % p for p in posicoes)
    saida += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objetos) + 1, inicio_xref)
    return bytes(saida)


def uma_coluna(linhas: list[str]) -> list[Texto]:
    return [(50, 790 - 16 * i, linha) for i, linha in enumerate(linhas)]


def duas_colunas(lateral: list[str], principal: list[str]) -> list[Texto]:
    """Barra lateral à esquerda e a coluna principal começando a 37% da largura, como nos modelos do Canva.

    As linhas das duas colunas ficam em alturas diferentes, como quase sempre acontece de verdade.
    """
    return [(40, 782 - 16 * i, t) for i, t in enumerate(lateral)] + [
        (220, 790 - 16 * i, t) for i, t in enumerate(principal)
    ]


# Currículo inventado: Maria Exemplo não existe, e example.com é reservado para exemplos (RFC 2606)
CONTATO = ["Maria Exemplo", "maria@example.com"]
EXPERIENCIA = [
    "Experiência",
    "Estagiária de Desenvolvimento - Empresa Fictícia (2025 - atual)",
    "APIs REST em Python com FastAPI e banco PostgreSQL",
    "Painéis no Power BI e automações com Git e Docker",
]
FORMACAO = ["Formação", "Engenharia de Software - Faculdade Exemplo (2023 - 2027)"]
HABILIDADES = ["Habilidades", "Python, SQL, React, TypeScript", "Inglês intermediário"]

CURRICULO_COMPLETO = CONTATO + EXPERIENCIA + FORMACAO + HABILIDADES
