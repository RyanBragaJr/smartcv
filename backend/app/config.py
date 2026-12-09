from pydantic_settings import BaseSettings, SettingsConfigDict


class Configuracoes(BaseSettings):
    """Configurações lidas de variáveis de ambiente com o prefixo SMARTCV_ (ou de um arquivo .env).

    A chave da API da Anthropic (etapa 3) vai entrar aqui, lida só do .env do servidor.
    """

    model_config = SettingsConfigDict(env_file=".env", env_prefix="SMARTCV_")

    cors_origens: list[str] = ["http://localhost:5173"]


config = Configuracoes()
