import { useMemo, useState } from "react";
import { JobRow } from "./JobRow";
import type { JobStatus, SqlAgentServerStatus } from "../types";

const statusColors: Record<string, string> = {
  Succeeded: "status-pill success",
  Failed: "status-pill danger",
  Retry: "status-pill warning",
  "In Progress": "status-pill info",
};

type SortKey = "job_name" | "run_status" | "last_run_start" | "last_run_duration_seconds" | "message";
type SortDirection = "asc" | "desc";

function compareValues(a: JobStatus, b: JobStatus, key: SortKey): number {
  if (key === "last_run_duration_seconds") {
    const av = a.last_run_duration_seconds ?? -1;
    const bv = b.last_run_duration_seconds ?? -1;
    return av - bv;
  }

  if (key === "last_run_start") {
    const av = a.last_run_start ? new Date(a.last_run_start).getTime() : 0;
    const bv = b.last_run_start ? new Date(b.last_run_start).getTime() : 0;
    return av - bv;
  }

  const av = (a[key] ?? "").toString().toLowerCase();
  const bv = (b[key] ?? "").toString().toLowerCase();
  return av.localeCompare(bv);
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) {
    return "—";
  }
  const mins = Math.floor(seconds / 60);
  if (mins < 1) {
    return `${seconds}s`;
  }
  return `${mins}m ${seconds % 60}s`;
}

function formatTimestamp(value: string | null): string {
  if (!value) {
    return "Never";
  }
  return new Date(value).toLocaleString();
}

export function ServerPanel({
  status,
  viewMode,
}: {
  status: SqlAgentServerStatus;
  viewMode: "tiles" | "grid";
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("last_run_start");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const sortedJobs = useMemo(() => {
    const copy = [...status.jobs];
    copy.sort((a, b) => {
      const base = compareValues(a, b, sortKey);
      return sortDirection === "asc" ? base : -base;
    });
    return copy;
  }, [status.jobs, sortDirection, sortKey]);

  function toggleSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(nextKey);
    setSortDirection("asc");
  }

  function sortLabel(key: SortKey): string {
    if (sortKey !== key) {
      return "";
    }
    return sortDirection === "asc" ? " ▲" : " ▼";
  }

  if (status.error) {
    return (
      <section className="server-panel server-panel--error">
        <header>
          <h3>{status.server}</h3>
          <span className="status-pill danger">Error</span>
        </header>
        <p className="error-copy">{status.error}</p>
      </section>
    );
  }

  return (
    <section className="server-panel">
      <header>
        <h3>{status.server}</h3>
        <div className="server-panel-actions">
          <span className="status-count">{status.jobs.length} jobs</span>
          <button
            type="button"
            className="server-toggle-btn"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${status.server}`}
          >
            {collapsed ? "Expand" : "Collapse"}
          </button>
        </div>
      </header>
      {!collapsed &&
        (viewMode === "tiles" ? (
          <div className="job-grid">
            {sortedJobs.map((job) => (
              <JobRow key={job.job_id} job={job} />
            ))}
          </div>
        ) : (
          <div className="job-table-wrap">
            <table className="job-table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="sort-btn" onClick={() => toggleSort("job_name")}>
                      Job{sortLabel("job_name")}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-btn" onClick={() => toggleSort("run_status")}>
                      Status{sortLabel("run_status")}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-btn" onClick={() => toggleSort("last_run_start")}>
                      Last Start{sortLabel("last_run_start")}
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => toggleSort("last_run_duration_seconds")}
                    >
                      Duration{sortLabel("last_run_duration_seconds")}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-btn" onClick={() => toggleSort("message")}>
                      Message{sortLabel("message")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedJobs.map((job) => (
                  <tr key={job.job_id}>
                    <td>{job.job_name}</td>
                    <td>
                      <span className={statusColors[job.run_status] ?? "status-pill neutral"}>
                        {job.run_status}
                      </span>
                    </td>
                    <td>{formatTimestamp(job.last_run_start)}</td>
                    <td>{formatDuration(job.last_run_duration_seconds)}</td>
                    <td>{job.message ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </section>
  );
}
