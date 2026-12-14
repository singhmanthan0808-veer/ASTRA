from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

SERVICE_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    PORT: int = 8000

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-5.4-mini"
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"
    MAX_COMPLETION_TOKENS: int = 2048
    OPENAI_TIMEOUT_SECONDS: float = 60.0

    # The installer generates this value in the local .env file.
    INTERNAL_AI_SECRET: str

    ASTRA_AI_DATABASE_URL: str = ""
    # Mock text responses are permitted only when explicitly enabled.
    ALLOW_MOCK_AI: bool = True

    # Set this to a finance-approved conversion rate to expose INR estimates.
    # Zero means INR estimates are omitted rather than guessed.
    USD_TO_INR_RATE: float = 0.0

    model_config = SettingsConfigDict(
        env_file=SERVICE_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )


settings = Settings()