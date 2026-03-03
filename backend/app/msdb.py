from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import datetime
from typing import Iterable, List
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import pyodbc

from .models import JobStatus, SqlAgentServerConfig, SqlAgentServerStatus

MSDB_LATEST_RUNS_QUERY = """
WITH job_runs AS (
    SELECT
        sj.job_id,
        sj.name AS job_name,
        sh.run_status,
        sh.run_date,
        sh.run_time,
        sh.run_duration,
        sh.message,
        ROW_NUMBER() OVER (PARTITION BY sj.job_id ORDER BY sh.instance_id DESC) AS rn
    FROM msdb.dbo.sysjobs sj
    LEFT JOIN msdb.dbo.sysjobhistory sh
        ON sj.job_id = sh.job_id AND sh.step_id = 0
    join msdb.dbo.sysjobschedules jsch on sj.job_id = jsch.job_id
    join msdb.dbo.sysschedules sch on sch.schedule_id = jsch.schedule_id
    where sj.enabled = 1
        and sj.category_id = 0
        and sch.enabled = 1
)
SELECT
    job_id,
    job_name,
    run_status,
    run_date,
    run_time,
    run_duration,
    message
FROM job_runs
WHERE rn = 1
and run_status is not null
ORDER BY job_name;
"""

_STATUS_LOOKUP = {
    0: "Failed",
    1: "Succeeded",
    2: "Retry",
    3: "Canceled",
    4: "In Progress",
}


@dataclass
class _ServerQueryContext:
    config: SqlAgentServerConfig
    timeout_seconds: int


async def fetch_job_statuses(
    servers: Iterable[SqlAgentServerConfig], timeout_seconds: int
) -> List[SqlAgentServerStatus]:
    """Fan-out queries to the configured SQL Agent servers."""

    loop = asyncio.get_running_loop()
    tasks = [
        loop.run_in_executor(None, _query_single_server, _ServerQueryContext(server, timeout_seconds))
        for server in servers
        if server.poll_enabled
    ]

    results = await asyncio.gather(*tasks, return_exceptions=True)
    payload: List[SqlAgentServerStatus] = []
    for server, result in zip((s for s in servers if s.poll_enabled), results, strict=False):
        if isinstance(result, Exception):
            payload.append(SqlAgentServerStatus(server=server.name, jobs=[], error=str(result)))
        else:
            payload.append(result)
    return payload


def _query_single_server(ctx: _ServerQueryContext) -> SqlAgentServerStatus:
    server = ctx.config
    try:
        connection = pyodbc.connect(
            server.connection_string,
            timeout=ctx.timeout_seconds,
            autocommit=True,
        )
    except pyodbc.Error as exc:  # pragma: no cover - requires driver
        return SqlAgentServerStatus(server=server.name, jobs=[], error=str(exc))

    try:
        cursor = connection.cursor()
        cursor.execute(MSDB_LATEST_RUNS_QUERY)
        rows = cursor.fetchall()
    except pyodbc.Error as exc:  # pragma: no cover
        return SqlAgentServerStatus(server=server.name, jobs=[], error=str(exc))
    finally:
        connection.close()

    jobs = [_row_to_job_status(row, server.timezone) for row in rows]
    if server.max_jobs:
        jobs = jobs[: server.max_jobs]
    return SqlAgentServerStatus(server=server.name, jobs=jobs)


def _row_to_job_status(row, timezone_name: str | None) -> JobStatus:
    run_status_code = int(row.run_status) if row.run_status is not None else -1
    last_run_start = _parse_msdb_datetime(row.run_date, row.run_time)
    if last_run_start and timezone_name:
        last_run_start = _apply_timezone(last_run_start, timezone_name)

    return JobStatus(
        job_id=str(row.job_id),
        job_name=row.job_name,
        run_status=_STATUS_LOOKUP.get(run_status_code, "Unknown"),
        run_outcome_code=run_status_code,
        last_run_start=last_run_start,
        last_run_duration_seconds=_duration_to_seconds(row.run_duration),
        message=row.message,
    )


def _parse_msdb_datetime(run_date, run_time) -> datetime | None:
    if not run_date:
        return None
    try:
        date_int = int(run_date)
    except (TypeError, ValueError):
        return None

    time_int = int(run_time) if run_time is not None else 0
    date_part = f"{date_int:08d}"
    time_part = f"{time_int:06d}"
    try:
        return datetime.strptime(f"{date_part} {time_part}", "%Y%m%d %H%M%S")
    except ValueError:
        return None


def _duration_to_seconds(value) -> int | None:
    if value in (None, ""):
        return None
    try:
        duration = int(value)
    except (TypeError, ValueError):
        return None

    hours = duration // 10000
    minutes = (duration % 10000) // 100
    seconds = duration % 100
    return hours * 3600 + minutes * 60 + seconds


def _apply_timezone(dt: datetime, timezone_name: str) -> datetime:
    try:
        tz = ZoneInfo(timezone_name)
    except (ZoneInfoNotFoundError, ValueError):
        return dt
    return dt.replace(tzinfo=tz)
