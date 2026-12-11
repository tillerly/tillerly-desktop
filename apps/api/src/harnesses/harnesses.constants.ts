import { CLAUDE_PLUGIN } from './claude/claude.plugin';
import type { HarnessPlugin } from './harness-plugin.interface';
import type { HarnessConfigurationChange, HarnessUsageAnswer } from './harnesses.interface';
import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';

// The harness a member's agents run on until they select one: Claude Code. Its models, its default
// model and its names are its plug-in's (HARNESS_PLUGINS, D105).
export const DEFAULT_HARNESS: HarnessPlugin = CLAUDE_PLUGIN;
export const DEFAULT_HARNESS_KEY = DEFAULT_HARNESS.harness.key;

// How a member's harness logs in until they choose: the account logged in the CLI (the column's
// default too).
export const DEFAULT_AUTH_MODE: HarnessAuthMode = 'account';

// The login a person's Runner checks a harness with, by whether every member of theirs set an API key
// (D179): the account's login else, which one of their tenants needs.
export const CHECKED_WITH: Record<`${boolean}`, HarnessAuthMode> = {
  true: 'api_key',
  false: DEFAULT_AUTH_MODE,
};

// A harness's usage before its member's Runner answered a reading of it: since the API started.
export const UNREAD_USAGE: HarnessUsageAnswer = {
  state: 'unread',
  windows: [],
  details: null,
  message: null,
  readAt: null,
  answeredAt: null,
  answeredAskAt: null,
};

// What of a harness's configuration the member's Runner reads: a change of one asks
// it to check the harness and read the usage again; the default model it never reads.
export const RUNNER_READS: readonly (keyof HarnessConfigurationChange)[] = [
  'binaryPath',
  'authMode',
];

// The descriptors HarnessDescriptors resolves: one provider, every harness the API schedules on.
export const HARNESS_DESCRIPTORS = Symbol('HARNESS_DESCRIPTORS');
