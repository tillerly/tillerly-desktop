import type { z } from 'zod';
import type {
  codeHostChoiceSchema,
  codeHostChoiceStateSchema,
  codeHostRefSchema,
} from './code-hosts.validators';
// A pull request's state in the domain's words: a draft is open; closed is closed unmerged —
// declined, superseded, or closed by its author. Each code host's adapter translates its own.
export type PullRequestState = 'open' | 'merged' | 'closed';

export type CodeHostChoice = z.infer<typeof codeHostChoiceSchema>;

export type CodeHostChoiceState = z.infer<typeof codeHostChoiceStateSchema>;

export type CodeHostRef = z.infer<typeof codeHostRefSchema>;
