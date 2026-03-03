import type { JobStatus } from "../types";

const statusColors: Record<string, string> = {
  Succeeded: "status-pill success",
  Failed: "status-pill danger",
  Retry: "status-pill warning",
  "In Progress": "status-pill info",
};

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

export function JobRow({ job }: { job: JobStatus }) {
  const pillClass = statusColors[job.run_status] ?? "status-pill neutral";

  return (
    <article className="job-row">
      <header className="job-row__header">
        <span className={pillClass}>{job.run_status}</span>
        <h4 title={job.job_name}>{job.job_name}</h4>
      </header>
      <dl>
        <div>
          <dt>Last Start</dt>
          <dd>{formatTimestamp(job.last_run_start)}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{formatDuration(job.last_run_duration_seconds)}</dd>
        </div>
        <div>
          <dt>Message</dt>
          <dd>{job.message ?? "—"}</dd>
        </div>
      </dl>
    </article>
  );
}
