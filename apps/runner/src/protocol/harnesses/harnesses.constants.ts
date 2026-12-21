import type { HarnessAuthMode } from './harnesses.types';

// Whether a login has a plan whose usage can be read: an API key is billed per token. The Runner
// reads the usage of the harnesses whose login has one, and the API answers the others as billed per
// token.
export const LOGIN_HAS_PLAN: Readonly<Record<HarnessAuthMode, boolean>> = {
  account: true,
  api_key: false,
};

// The bounds of what a Runner reports: its body is at most JSON_BODY_MAX_BYTES, but each
// field is bounded on its own, as any input from outside the API.
export const REPORT_NAME_MAX_CHARS = 200;
export const REPORT_TEXT_MAX_CHARS = 2_000;
export const REPORT_SERVERS_MAX = 200;
export const REPORT_HARNESSES_MAX = 20;
export const USAGE_WINDOWS_MAX = 20;

// A git command the API names in a policy (D137): one word of git's, lowercase letters and
// dashes — what a harness's rule can hold as a word, never a pattern or an option. Which commands is
// the API's choice; whatever it names, the session's sandbox writes nothing and reaches no host (D88),
// the Runner's fixed limit, and its deny rules refuse the known writes and dangerous options.
export const GIT_COMMAND = /^[a-z][a-z-]*$/;
export const GIT_COMMAND_RULE = 'a git command in lowercase letters and dashes, such as log';
export const GIT_COMMANDS_MAX = 20;
