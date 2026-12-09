import pytest

from app.pdf import TAMANHO_MAXIMO, EntradaInvalida, ler_pdf
from tests.pdf_ficticio import (
    CONTATO,
    CURRICULO_COMPLETO,
    EXPERIENCIA,
    FORMACAO,
    HABILIDADES,
    criar_pdf,
    duas_colunas,
    uma_coluna,
)


def test_le_o_texto_com_acentos():
    pdf = ler_pdf(criar_pdf([uma_coluna(CURRICULO_COMPLETO)]))
    assert "Estagiária de Desenvolvimento" in pdf.texto
    assert "Inglês intermediário" in pdf.texto
    assert pdf.paginas == 1
    assert not pdf.duas_colunas


def test_percebe_duas_colunas():
    pdf = ler_pdf(criar_pdf([duas_colunas(CONTATO + HABILIDADES, EXPERIENCIA + FORMACAO)]))
    assert pdf.duas_colunas


def test_palavras_no_meio_da_linha_nao_viram_segunda_coluna():
    # Um trecho em negrito em cada linha, cada um começando num ponto diferente do meio da folha
    negritos = [(150 + 13 * i, 790 - 16 * i, "destaque") for i in range(len(CURRICULO_COMPLETO))]
    pdf = ler_pdf(criar_pdf([uma_coluna(CURRICULO_COMPLETO) + negritos]))
    assert not pdf.duas_colunas


def test_pdf_so_com_imagem_nao_tem_texto():
    assert ler_pdf(criar_pdf([[]])).texto.strip() == ""


def test_junta_o_texto_das_paginas():
    pdf = ler_pdf(criar_pdf([uma_coluna(CONTATO), uma_coluna(FORMACAO)]))
    assert pdf.paginas == 2
    assert "Maria Exemplo" in pdf.texto and "Faculdade Exemplo" in pdf.texto


@pytest.mark.parametrize(
    ("dados", "mensagem"),
    [
        (b"MZ\x90\x00 um programa renomeado para .pdf", "não é um PDF"),
        (criar_pdf([uma_coluna(CONTATO)]) + b"0" * TAMANHO_MAXIMO, "2 MB"),
        (criar_pdf([uma_coluna(CONTATO)] * 4), "4 páginas"),
        (b"%PDF-1.4\nisto nao e um pdf de verdade", "Não consegui ler"),
    ],
    ids=["nao-e-pdf", "grande-demais", "paginas-demais", "quebrado"],
)
def test_recusa_arquivos_que_nao_servem(dados, mensagem):
    with pytest.raises(EntradaInvalida, match=mensagem):
        ler_pdf(dados)
