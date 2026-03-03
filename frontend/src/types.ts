export type JobStatus = {
  job_id: string;
  job_name: string;
  run_status: string;
  run_outcome_code: number;
  last_run_start: string | null;
  last_run_duration_seconds: number | null;
  message: string | null;
};

export type SqlAgentServerStatus = {
  server: string;
  jobs: JobStatus[];
  error?: string | null;
};
