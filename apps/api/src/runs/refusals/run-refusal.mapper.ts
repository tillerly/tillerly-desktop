import { Injectable } from '@nestjs/common';
import type { DeniedToolFact, RefusedHostFact } from './refusals.interface';
import type { DeniedToolRow, RefusedHostRow } from './refusals.types';

// A row PostgreSQL grouped of a session's refusals ↔ the fact the Policy's page reads: its time once
// as an ISO string.
@Injectable()
export class RunRefusalMapper {
  toDeniedTool(row: DeniedToolRow): DeniedToolFact {
    return {
      tool: row.tool,
      harnessKey: row.harness_key,
      runs: row.runs,
      lastAt: row.last_at.toISOString(),
      lastRunId: row.last_run_id,
    };
  }

  toRefusedHost(row: RefusedHostRow): RefusedHostFact {
    return {
      host: row.host,
      port: row.port,
      runs: row.runs,
      lastAt: row.last_at.toISOString(),
      lastRunId: row.last_run_id,
    };
  }
}
