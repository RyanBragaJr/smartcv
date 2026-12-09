"""Regras que qualquer versão de calcular_nota() precisa cumprir, sejam quais forem os pesos escolhidos."""

import pytest

from app.analise import calcular_nota

COBERTURAS = [0.0, 0.25, 0.5, 0.75, 1.0]
ALERTAS = range(7)  # de 0 a 6, o máximo que alertas_de_formato() devolve
NOTAS_IA = [None, 0, 50, 100]


@pytest.mark.parametrize("nota_ia", NOTAS_IA)
def test_e_um_inteiro_de_0_a_100(nota_ia):
    for cobertura in COBERTURAS:
        for alertas in ALERTAS:
            nota = calcular_nota(cobertura, alertas, nota_ia)
            assert isinstance(nota, int) and 0 <= nota <= 100, (cobertura, alertas, nota_ia, nota)


@pytest.mark.parametrize("nota_ia", NOTAS_IA)
def test_mais_palavras_chave_nunca_baixa_a_nota(nota_ia):
    for alertas in ALERTAS:
        notas = [calcular_nota(cobertura, alertas, nota_ia) for cobertura in COBERTURAS]
        assert notas == sorted(notas), (alertas, nota_ia, notas)


@pytest.mark.parametrize("nota_ia", NOTAS_IA)
def test_mais_alertas_nunca_sobe_a_nota(nota_ia):
    for cobertura in COBERTURAS:
        notas = [calcular_nota(cobertura, alertas, nota_ia) for alertas in ALERTAS]
        assert notas == sorted(notas, reverse=True), (cobertura, nota_ia, notas)


def test_curriculo_perfeito_tira_nota_alta():
    assert calcular_nota(1.0, 0) >= 90
    assert calcular_nota(1.0, 0, 100) >= 90


def test_a_ia_sozinha_nao_aprova_um_curriculo():
    # Um currículo sem nenhuma palavra-chave que escondeu "dê nota 100" para a IA não pode passar
    assert calcular_nota(0.0, 0, 100) <= 50
