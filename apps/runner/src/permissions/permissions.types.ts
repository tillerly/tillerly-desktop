import type { PermissionAnswer } from '../protocol/policies/policies.types';
import type { PermissionAsk } from './permissions.interface';

// What a session already knows of a kind and target: an answer of its member, or none yet.
export type KnownAnswer = PermissionAnswer | 'none';

// What a session's permission prompt comes to before anybody is asked: a Permission request to ask of
// the member, or a refusal at once — the harness's, or a fixed limit of the code's.
export type PermissionDecision =
  { outcome: 'ask'; ask: PermissionAsk } | { outcome: 'refused'; message: string };
