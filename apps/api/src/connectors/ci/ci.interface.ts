import type { BuildState } from './ci.types';

// The builds a CI provider ran on one commit of one repository.
export interface CiBuildsQuery {
  commit: string;
  // The git remote of the repository, as the project knows it: SSH or HTTPS.
  repositoryUrl: string;
}

// A CI provider's MCP server, through which a Fix the build session reads a red build, and the exact
// tools of it that read builds, jobs and logs — never every tool of the server.
export interface CiMcp {
  connectorKey: string;
  tools: readonly string[];
}

// The handle a Fix the build session passes its CI's log tools: the red build's link, as the session
// was told it (`FailedBuild.webUrl`). The adapter that owns that link reads the build by it (D163).
export interface CiBuildRef {
  url: string;
}

// A job of a build, as a CI log reader lists the failed ones: the id its logs are read by, and the
// name the agent reads.
export interface CiJob {
  id: string;
  name: string;
}

// One job of a build, by the id a CI log reader reads its log by.
export interface CiJobRef {
  url: string;
  id: string;
}

// How much of a job's log to read: the tail of this many bytes, the end where a failure usually is
// (D163).
export interface CiLogTail {
  bytes: number;
}

// A job's log, as a CI log reader answers it: the tail read, how many bytes it is, and whether the
// whole log was longer than the tail.
export interface CiLog {
  content: string;
  bytes: number;
  truncated: boolean;
}

// A build, as every CI provider tells it.
export interface CiBuild {
  // The provider's own id of the build.
  externalId: string;
  pipeline: string;
  number: number;
  commit: string;
  state: BuildState;
  webUrl: string;
  startedAt: Date | null;
  finishedAt: Date | null;
}
