import type { RunFailureKind } from '@tillerly/runner/protocol/runs/runs.types';
import type { FixPage } from './stops.types';

// Whether a resolver's session that failed so asks its member (D159): never a cancel, which
// they made, nor an interruption of its Runner, which the Runner app shows.
export const FAILURE_ASKS_ITS_MEMBER: Readonly<Record<RunFailureKind, boolean>> = {
  cancelled: false,
  interrupted: false,
  timeout: true,
  unknown_servers: true,
  servers_missing: true,
  harness_missing: true,
  no_result: true,
  job_refused: true,
  other: true,
};

// The page of Settings that fixes a failure: the harness's CLI, its login or its MCP servers on
// Settings › Harness; a Runner that refused the job on Settings › This machine; an MCP server given that did
// not load on Settings › Connectors, where its credential is stored (D182).
// None for a timeout or another failure: Resume, or the session's page.
export const FIX_PAGES: Readonly<Record<RunFailureKind, FixPage | null>> = {
  cancelled: null,
  interrupted: null,
  timeout: null,
  unknown_servers: 'harness',
  servers_missing: 'connectors',
  harness_missing: 'harness',
  no_result: 'harness',
  job_refused: 'runner',
  other: null,
};

// The first line of a failed session's human action, before its failure's words.
export const COULD_NOT_GO_ON = 'The session could not go on';
