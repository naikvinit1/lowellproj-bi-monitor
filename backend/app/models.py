from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class SqlAgentServerConfig(BaseModel):
    """Represents a single SQL Server Agent source to monitor."""

    name: str = Field(..., description="Friendly server name")
    connection_string: str = Field(..., description="pyodbc connection string")
    poll_enabled: bool = Field(True, description="Toggle polling without removing config")
    timezone: Optional[str] = Field(
        default=None,
        description="Optional pytz / zoneinfo name if server timezone differs from host",
    )
    max_jobs: Optional[int] = Field(
        default=None,
        description="Cap the number of jobs returned per server (useful for testing)",
    )


class JobStatus(BaseModel):
    """Snapshot of the latest execution status for a SQL Agent job."""

    job_id: str
    job_name: str
    run_status: str
    run_outcome_code: int
    last_run_start: Optional[datetime] = None
    last_run_duration_seconds: Optional[int] = None
    message: Optional[str] = None


class SqlAgentServerStatus(BaseModel):
    """Response payload chunk for a single server."""

    server: str
    jobs: List[JobStatus] = Field(default_factory=list)
    error: Optional[str] = None
