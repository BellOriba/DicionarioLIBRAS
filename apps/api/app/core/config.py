from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "DicionarioLIBRAS API"
    app_env: str = "development"
    database_url: str = "postgresql+asyncpg://libras:libras@localhost:5432/libras_db"
    redis_url: str = "redis://localhost:6379/0"
    s3_endpoint_url: str = "http://localhost:9000"
    s3_bucket: str = "libras-assets"
    cors_origins: list[str] = ["http://localhost:3000"]


settings = Settings()
