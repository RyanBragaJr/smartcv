"""Abre o PDF do currículo só na memória e tira dele o texto e o desenho das colunas."""

import re
from collections import Counter
from dataclasses import dataclass
from io import BytesIO

from pypdf import PdfReader

TAMANHO_MAXIMO = 2 * 1024 * 1024  # 2 MB
PAGINAS_MAXIMAS = 3


class EntradaInvalida(ValueError):
    """Pedido recusado, com a mensagem pronta para mostrar à pessoa (a API responde 422)."""


@dataclass
class Pdf:
    texto: str
    paginas: int
    duas_colunas: bool


def ler_pdf(dados: bytes) -> Pdf:
    # Confere pelo conteúdo, não pelo nome: um arquivo qualquer renomeado para .pdf não passa
    if not dados.startswith(b"%PDF-"):
        raise EntradaInvalida("O arquivo não é um PDF.")
    if len(dados) > TAMANHO_MAXIMO:
        raise EntradaInvalida("O PDF passa de 2 MB.")
    try:
        leitor = PdfReader(BytesIO(dados))
        if leitor.is_encrypted:
            leitor.decrypt("")  # PDF protegido só contra edição abre com a senha vazia
        if len(leitor.pages) > PAGINAS_MAXIMAS:
            raise EntradaInvalida(f"O currículo tem {len(leitor.pages)} páginas. O limite é {PAGINAS_MAXIMAS}.")
        textos, colunas = [], False
        for pagina in leitor.pages:
            textos.append(pagina.extract_text())
            colunas = colunas or parece_duas_colunas(pagina.extract_text(extraction_mode="layout"))
    except EntradaInvalida:
        raise
    except Exception as erro:  # o pypdf levanta vários tipos de erro para arquivo quebrado ou com senha
        raise EntradaInvalida("Não consegui ler este PDF. Ele pode estar corrompido ou protegido por senha.") from erro
    return Pdf(texto="\n".join(textos), paginas=len(textos), duas_colunas=colunas)


# Começo de um bloco de texto: no início da linha ou depois de um vão de 3 espaços ou mais
INICIO_DE_BLOCO = re.compile(r"(?:^|\s{3,})(\S)")


def parece_duas_colunas(texto_em_layout: str) -> bool:
    """Duas colunas = muitas linhas com um bloco começando na mesma coluna do meio da folha.

    O modo layout do pypdf desenha a página com espaços no lugar dos vãos, então a 2ª coluna vira
    blocos que começam sempre no mesmo ponto. Datas alinhadas à direita e palavras soltas no meio
    da frase começam cada uma num ponto diferente e não enganam.
    """
    linhas = [linha for linha in texto_em_layout.splitlines() if linha.strip()]
    if not linhas:
        return False
    largura = max(map(len, linhas))
    inicios = Counter(
        bloco.start(1)
        for linha in linhas
        for bloco in INICIO_DE_BLOCO.finditer(linha)
        if 0.25 * largura <= bloco.start(1) <= 0.65 * largura
    )
    na_mesma_coluna = max(inicios.values(), default=0)
    return na_mesma_coluna >= 5 and na_mesma_coluna >= 0.3 * len(linhas)
