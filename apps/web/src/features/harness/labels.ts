import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type {
  HarnessCliLookup,
  HarnessLoginWay,
} from '@tillerly/contracts/harnesses/harnesses.types';
import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import type { GroupKey } from '@/lib/i18n/keys';

// What the Harness page shows for each value of the contract: the readiness's glyph, and the keys
// of the bundle that name the ways a harness logs in, how its account logs in again and where the
// Runner looks for its CLI.
//
// Whether sessions can start on the harness in use, as its glyph (D139): ready, a problem, or not
// checked yet.
export const READINESS_GLYPH: Record<HealthStatus, GlyphState> = {
  ok: 'done',
  error: 'failed',
  unknown: 'unset',
};

// The two ways a harness logs in, as the Account row names them, in the contract's order: each
// sentence takes the harness's names (wordsOf).
export const HARNESS_AUTH_MODE: Record<HarnessAuthMode, GroupKey<'harness', 'authMode'>> = {
  account: 'authMode.account',
  api_key: 'authMode.api_key',
};

// How the account of a harness logs in again, by the way its plug-in names (D105).
export const ACCOUNT_LOGIN: Record<HarnessLoginWay, GroupKey<'harness', 'auth.account'>> = {
  in_cli: 'auth.account.in_cli',
  command: 'auth.account.command',
};

// What an empty path to the CLI means, by where the Runner looks for it (D105).
export const CLI_LOOKUP: Record<
  HarnessCliLookup,
  GroupKey<'harness', 'configuration.cliLookup'>
> = {
  path_then_installers: 'configuration.cliLookup.path_then_installers',
  path: 'configuration.cliLookup.path',
};
