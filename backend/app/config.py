from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List, Optional

import yaml
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from .models import SqlAgentServerConfig

_BASE_DIR = Path(__file__).resolve().parents[1]
_CONFIG_DIR = _BASE_DIR / "config"
_DEFAULT_SERVERS_FILE = _CONFIG_DIR / "servers.yaml"
_SAMPLE_SERVERS_FILE = _CONFIG_DIR / "servers.sample.yaml"


class Settings(BaseSettings):
    """Runtime configuration for the monitoring API."""

    app_name: str = "Lowell BI Monitor"
    servers_file: Optional[str] = Field(
        default=None, description="Optional override path for the YAML server config"
    )
    cache_ttl_seconds: int = Field(60, ge=5, description="Client-side hint for caching job data")
    query_timeout_seconds: int = Field(15, ge=5, description="pyodbc timeout per server query")
    sql_servers: List[SqlAgentServerConfig] = Field(
        default_factory=list,
        description="List of SQL Agent servers to poll (overrides YAML config if provided)",
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="MONITOR_",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )


def _load_servers_from_file(path: Optional[str]) -> List[SqlAgentServerConfig]:
    """Load server definitions from the YAML file."""

    candidate = Path(path) if path else _DEFAULT_SERVERS_FILE
    if not candidate.exists():
        candidate = _SAMPLE_SERVERS_FILE
    if not candidate.exists():
        return []

    with candidate.open("r", encoding="utf-8") as handle:
        payload = yaml.safe_load(handle) or {}

    servers = payload.get("sql_servers", []) if isinstance(payload, dict) else payload
    return [SqlAgentServerConfig(**entry) for entry in servers]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached settings instance with server configs resolved."""

    settings = Settings()
    if not settings.sql_servers:
        settings.sql_servers = _load_servers_from_file(settings.servers_file)
    return settings
