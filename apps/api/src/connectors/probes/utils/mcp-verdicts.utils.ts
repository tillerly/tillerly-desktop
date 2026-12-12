import { Injectable } from '@nestjs/common';
import type { McpVerdict, McpVerdictFacts, McpVerdictRule } from '../probes.interface';

// The outcome of an MCP server's test, the first row that applies: the server refused the credential
// (401 or 403), it could not be reached — which says nothing about the credential, so nothing is
// recorded on it —, or it answered with fewer tools than the catalogue expects (the credential misses
// scopes). When none applies, it is connected (CONNECTED).
const VERDICTS: readonly McpVerdictRule[] = [
  {
    applies: ({ result }) => result.rejected,
    verdict: ({ result }) => ({
      outcome: { status: 'error', message: result.message },
      validations: ['error'],
    }),
  },
  {
    applies: ({ result }) => !result.ok,
    verdict: ({ result }) => ({
      outcome: { status: 'error', message: result.message },
      validations: [],
    }),
  },
  {
    applies: ({ result, minimum }) => result.toolNames.length < minimum.count,
    verdict: ({ result, minimum }) => ({
      outcome: {
        status: 'error',
        message: `Connected, but with only ${result.toolNames.length} tools: ${minimum.missing}`,
      },
      validations: ['error'],
    }),
  },
];

const CONNECTED: Pick<McpVerdictRule, 'verdict'> = {
  verdict: ({ result }) => ({
    outcome: { status: 'ok', message: result.message },
    validations: ['ok'],
  }),
};

// `McpVerdictsUtils`: the outcome of an MCP server's test, from a table — the credential refused,
// the server not reached, fewer tools than the catalogue's minimum, or connected — and what it
// records on the credential.
@Injectable()
export class McpVerdictsUtils {
  of(facts: McpVerdictFacts): McpVerdict {
    return (VERDICTS.find((rule) => rule.applies(facts)) ?? CONNECTED).verdict(facts);
  }
}
