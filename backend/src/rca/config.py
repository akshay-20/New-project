from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """App settings loaded from environment variables or a local .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "local"
    log_level: str = "INFO"
    database_url: str = "postgresql://rca:rca@localhost:5432/rca"
    anthropic_api_key: str = ""
    github_token: str = ""
    azure_devops_org_url: str = ""
    azure_devops_pat: str = ""
    webhook_shared_secret: str = "change-me"


@lru_cache
def get_settings() -> Settings:
    return Settings()
