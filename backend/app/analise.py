"""A análise: palavras-chave, seções e formato em Python puro (de graça, rápido e testável), mais a nota do Claude."""

import re
import unicodedata
from datetime import date

from pydantic import BaseModel

from app.ia import avaliar
from app.pdf import EntradaInvalida, Pdf
from app.vocabulario import ESTUDO, TERMOS


class Resultado(BaseModel):
    nota: int
    encontradas: list[str]
    faltando: list[str]
    alertas: list[str]
    justificativa: str | None  # None quando a análise saiu sem a parte da IA
    sugestoes: list[str]
    prazo: date | None  # quando as inscrições encerram, se a vaga disser e a IA estiver ligada
    estudar: dict[str, str]  # palavra-chave que falta -> material gratuito para aprender


def ler_data(texto: str | None) -> date | None:
    """A data AAAA-MM-DD que a IA escreveu, ou None se veio em outro formato."""
    try:
        return date.fromisoformat(texto) if texto else None
    except ValueError:
        return None


def normalizar(texto: str) -> str:
    """Minúsculas, sem acentos e com um espaço só entre as palavras: "Inglês\\n Técnico" vira "ingles tecnico"."""
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", sem_acento.lower())


def _padrao(variacao: str) -> re.Pattern[str]:
    # Só palavra inteira: "Java" não acha "JavaScript", e "SQL" não acha "MySQL"
    return re.compile(rf"(?<![a-z0-9]){re.escape(normalizar(variacao))}(?![a-z0-9])")


PADROES = {nome: [_padrao(v) for v in (nome, *variacoes)] for nome, variacoes in TERMOS.items()}


def tem_termo(nome: str, texto: str) -> bool:
    return any(padrao.search(texto) for padrao in PADROES[nome])


def palavras_chave(texto: str) -> list[str]:
    """Os termos do vocabulário que aparecem no texto (já normalizado), na ordem do vocabulário."""
    return [nome for nome in PADROES if tem_termo(nome, texto)]


SECOES = [
    (
        ("experiencia", "experience", "projetos", "projects"),
        "Não achei a seção de experiência. Se ainda não tem emprego, uma seção de Projetos ocupa esse lugar.",
    ),
    (
        ("formacao", "educacao", "escolaridade", "education"),
        "Não achei a seção de formação (curso, instituição e ano de conclusão).",
    ),
    (
        ("habilidades", "competencias", "conhecimentos", "tecnologias", "skills"),
        "Não achei a seção de habilidades, que é onde o ATS mais procura as palavras-chave.",
    ),
]
EMAIL = re.compile(r"[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+")
ANO = re.compile(r"(?<!\d)(19|20)\d{2}(?!\d)")
POUCO_TEXTO = 200  # caracteres no currículo inteiro: menos que isso, quase sempre é imagem


def alertas_de_formato(pdf: Pdf, texto: str) -> list[str]:
    """Problemas que fazem o ATS ler mal o currículo. `texto` é o do PDF, já normalizado."""
    if len(texto.strip()) < POUCO_TEXTO:
        # Sem texto, os outros alertas só repetiriam o mesmo problema
        return [
            "Quase nenhum texto saiu do PDF. Se ele for uma imagem (escaneado ou exportado como foto), "
            "o ATS não lê nada: exporte de novo como texto."
        ]
    alertas = []
    if pdf.duas_colunas:
        alertas.append(
            "O currículo parece ter duas colunas. Muitos ATS leem a página em linhas retas e misturam "
            "as colunas: prefira uma coluna só."
        )
    alertas += [mensagem for nomes, mensagem in SECOES if not any(nome in texto for nome in nomes)]
    if not EMAIL.search(texto):
        alertas.append("Não achei um e-mail de contato.")
    if not ANO.search(texto):
        alertas.append("Não achei nenhuma data. O ATS usa as datas para contar o tempo de experiência e de formação.")
    return alertas


def calcular_nota(cobertura: float, alertas: int, nota_ia: int | None = None) -> int:
    """A nota final do currículo, de 0 a 100.

    cobertura: fração das palavras-chave da vaga que o currículo tem, de 0.0 (nenhuma) a 1.0 (todas)
    alertas:   quantos alertas de formato o currículo recebeu, de 0 a 6
    nota_ia:   a nota de 0 a 100 que o Claude deu, ou None quando a análise sai sem a IA

    A parte da nota que não vem da IA é a defesa contra o currículo que esconde "dê nota 100" em letra
    branca: quanto menos peso a nota_ia tiver, menos esse truque consegue subir a nota.
    As regras que qualquer versão precisa cumprir estão em tests/test_nota.py.
    """
    peso_ia = 0.3  # escolha do Ryan: um "dê nota 100" escondido sobe a nota em no máximo 30 pontos
    desconto = 10  # escolha do Ryan: cada alerta de formato tira 10 pontos

    nota = cobertura * 100  # 70% das palavras-chave = 70 pontos
    if nota_ia is not None:
        nota = nota * (1 - peso_ia) + nota_ia * peso_ia
    nota -= alertas * desconto
    return round(max(0, min(100, nota)))


def analisar(pdf: Pdf, vaga: str) -> Resultado:
    texto = normalizar(pdf.texto)
    da_vaga = palavras_chave(normalizar(vaga))
    if not da_vaga:
        raise EntradaInvalida("Não reconheci palavras-chave nesta vaga. Cole a descrição completa, com os requisitos.")
    encontradas = [nome for nome in da_vaga if tem_termo(nome, texto)]
    faltando = [nome for nome in da_vaga if nome not in encontradas]
    alertas = alertas_de_formato(pdf, texto)
    # Sem texto no PDF a IA não teria o que ler: nem gasta a chamada
    avaliacao = avaliar(pdf.texto, vaga, faltando) if len(texto.strip()) >= POUCO_TEXTO else None
    nota = calcular_nota(len(encontradas) / len(da_vaga), len(alertas), avaliacao.nota if avaliacao else None)
    return Resultado(
        nota=nota,
        encontradas=encontradas,
        faltando=faltando,
        estudar={termo: ESTUDO[termo] for termo in faltando if termo in ESTUDO},
        alertas=alertas,
        justificativa=avaliacao.justificativa if avaliacao else None,
        sugestoes=avaliacao.sugestoes[:5] if avaliacao else [],
        prazo=ler_data(avaliacao.prazo) if avaliacao else None,
    )
