// How a process ended: its exit code (null when a signal ended it), or why it could not start.
export interface ProcessExit {
  code: number | null;
  error?: Error;
}
