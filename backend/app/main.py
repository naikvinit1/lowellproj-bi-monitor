from __future__ import annotations

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings, get_settings
from .models import SqlAgentServerStatus
from .msdb import fetch_job_statuses

app = FastAPI(title="Lowell BI Monitor API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/jobs", response_model=list[SqlAgentServerStatus])
async def read_job_statuses(settings: Settings = Depends(get_settings)) -> list[SqlAgentServerStatus]:
    if not settings.sql_servers:
        raise HTTPException(status_code=503, detail="No SQL Agent servers configured")

    return await fetch_job_statuses(settings.sql_servers, settings.query_timeout_seconds)
