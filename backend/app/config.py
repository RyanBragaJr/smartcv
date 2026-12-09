from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Configuracoes(BaseSettings):
    """Configurações lidas de variáveis de ambiente com o prefixo SMARTCV_ (ou de um arquivo .env)."""

    model_config = SettingsConfigDict(env_file=".env", env_prefix="SMARTCV_")

    cors_origens: list[str] = ["http://localhost:5173"]
    # SMARTCV_ANTHROPIC_API_KEY no .env do servidor. Vazia, a análise sai sem a parte da IA.
    # SecretStr esconde o valor quando a configuração aparece num log ou num erro.
    anthropic_api_key: SecretStr = SecretStr("")


config = Configuracoes()
