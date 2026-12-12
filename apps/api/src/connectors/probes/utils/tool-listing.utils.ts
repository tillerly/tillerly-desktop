import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import type {
  ConnectorTools,
  McpProbeResult,
  ProbeMissRule,
  ToolListingAnswerFacts,
  ToolListingAnswerRule,
  ToolListingFacts,
  ToolListingMissRule,
} from '../probes.interface';
import type { ConnectorToolsMiss } from '../probes.types';

// Why a connector's server is not asked for its tools (D155), the first row that applies: the
// harness reaches it with its own login (a claude.ai connector), which this service never holds; an
// API the agents reach through no MCP server (a site of a tracker); no address; no usable credential.
// When none applies, the server is asked.
const BEFORE_PROBE: readonly ToolListingMissRule[] = [
  { applies: ({ connector }) => connector.authMode === 'harness', miss: 'harness_login' },
  {
    applies: ({ connector, server }) => connector.kind === 'api' && server === null,
    miss: 'not_mcp',
  },
  { applies: ({ server }) => server === null, miss: 'no_url' },
  {
    applies: ({ connector, problem }) => problem !== null || connector.credential === null,
    miss: 'no_credential',
  },
];

// What a probe says when its server did not list its tools: it refused the credential (401 or 403),
// or it did not answer. When none applies, it listed them.
const OF_PROBE: readonly ProbeMissRule[] = [
  { applies: (result) => result.rejected, miss: 'credential_refused' },
  { applies: (result) => !result.ok, miss: 'unreachable' },
];

// The tools answered, the first row that applies: the server's list, then the integrations' on that
// server; when none applies, none (NO_TOOLS).
const ANSWERS: readonly ToolListingAnswerRule[] = [
  {
    applies: ({ probe }) => probe?.ok === true,
    tools: ({ probe }) => Array.from(probe?.toolNames ?? []),
    source: 'server',
  },
  {
    applies: ({ integrationTools }) => integrationTools.length > 0,
    tools: ({ integrationTools }) => Array.from(integrationTools),
    source: 'integration',
  },
];

const NO_TOOLS: Pick<ToolListingAnswerRule, 'tools' | 'source'> = { tools: () => [], source: null };

// The server's words, by miss: only a server that did not answer says why (a refused credential is
// told by its miss, never by what the server echoed).
const MESSAGES: Record<ConnectorToolsMiss, (probe: McpProbeResult | null) => string | null> = {
  harness_login: () => null,
  not_mcp: () => null,
  no_url: () => null,
  no_credential: () => null,
  credential_refused: () => null,
  unreachable: (probe) => probe?.message ?? null,
};

// `ToolListingUtils`: a connector's tools read live for the Policies page, writing nothing (D155)
// — why its server is not asked (`missBeforeProbe`), why it gave no tools (`missOfProbe`), and
// the tools answered, the server's list before the integrations' (`answerOf`).
@Injectable()
export class ToolListingUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // Why the server is not asked; null: it is.
  missBeforeProbe(facts: ToolListingFacts): ConnectorToolsMiss | null {
    return BEFORE_PROBE.find((rule) => rule.applies(facts))?.miss ?? null;
  }

  // Why the server asked gave no tools; null: it listed them.
  missOfProbe(result: McpProbeResult): ConnectorToolsMiss | null {
    return OF_PROBE.find((rule) => rule.applies(result))?.miss ?? null;
  }

  answerOf(facts: ToolListingAnswerFacts): ConnectorTools {
    const answer = ANSWERS.find((rule) => rule.applies(facts)) ?? NO_TOOLS;
    return {
      tools: answer.tools(facts),
      source: answer.source,
      miss: facts.miss,
      message:
        this.optional.listOf(facts.miss).map((miss) => MESSAGES[miss](facts.probe))[0] ?? null,
    };
  }
}
