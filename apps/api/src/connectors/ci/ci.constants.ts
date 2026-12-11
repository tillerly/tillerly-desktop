// Every CI provider the build sync asks, each one a `CiProvider` adapter.
export const CI_PROVIDERS = Symbol('CI_PROVIDERS');

// The CI providers whose logs a Fix the build session reads over REST, each a `CiLogReader` adapter
// (D163): only those whose vendor MCP server is not used for logs register here. Buildkite is the
// first and, today, the only one — GitHub and GitLab read their logs through their own MCP server.
export const CI_LOG_READERS = Symbol('CI_LOG_READERS');

// How much of a job's log `read_ci_log` reads when the agent names no size: the tail of the last
// 64 KiB, the end where a failing step's error usually is (D163).
export const CI_LOG_TAIL_DEFAULT_BYTES = 64 * 1024;

// The most of a job's log one `read_ci_log` call reads, whatever the agent asks: a ceiling on the
// tail, so one call cannot fill a session's budget (D163).
export const CI_LOG_TAIL_MAX_BYTES = 1024 * 1024;
