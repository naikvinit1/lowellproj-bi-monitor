import { useEffect, useMemo, useState } from "react";
import { fetchJobStatuses } from "./api/jobs";
import { ServerPanel } from "./components/ServerPanel";
import type { SqlAgentServerStatus } from "./types";

export default function App() {
  const [statuses, setStatuses] = useState<SqlAgentServerStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [viewMode, setViewMode] = useState<"tiles" | "grid">("tiles");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchJobStatuses();
        if (!cancelled) {
          setStatuses(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError((err as Error).message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    load();

    const interval = setInterval(() => setTick((prev) => prev + 1), 60_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [tick]);

  const summary = useMemo(() => {
    return statuses.map((serverStatus) => {
      const totalJobs = serverStatus.jobs.length;
      const failedJobs = serverStatus.jobs.filter((job) => job.run_status === "Failed").length;
      const hasError = Boolean(serverStatus.error);

      return {
        server: serverStatus.server,
        totalJobs,
        failedJobs,
        hasError,
      };
    });
  }, [statuses]);

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Daily Ops Pulse</p>
          <h1>SQL Agent Watchboard</h1>
          <p className="subtitle">
            Live snapshot of overnight pipelines across every monitored server.
          </p>
          <div className="hero-stats">
            {summary.map((item) => (
              <div key={item.server} className="server-summary-card">
                <p className="server-summary-name" title={item.server}>
                  {item.server}
                </p>
                {item.hasError ? (
                  <p className="server-summary-error">Connection error</p>
                ) : (
                  <p className="server-summary-metrics">
                    <span>{item.failedJobs}</span> failed / <span>{item.totalJobs}</span> total
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="hero-actions">
          <div className="view-toggle" role="group" aria-label="Job layout mode">
            <button
              type="button"
              className={viewMode === "tiles" ? "toggle-btn active" : "toggle-btn"}
              onClick={() => setViewMode("tiles")}
            >
              Tiles
            </button>
            <button
              type="button"
              className={viewMode === "grid" ? "toggle-btn active" : "toggle-btn"}
              onClick={() => setViewMode("grid")}
            >
              Grid
            </button>
          </div>
          <button onClick={() => setTick((prev) => prev + 1)} disabled={loading}>
            {loading ? "Refreshing" : "Refresh now"}
          </button>
          <span className="small-copy">Auto-refresh every 60s</span>
        </div>
      </header>

      {error && <div className="banner banner--error">{error}</div>}

      <main className="panels">
        {loading && statuses.length === 0 ? (
          <p className="placeholder">Loading job telemetry…</p>
        ) : (
          statuses.map((status) => (
            <ServerPanel key={status.server} status={status} viewMode={viewMode} />
          ))
        )}
      </main>
    </div>
  );
}
