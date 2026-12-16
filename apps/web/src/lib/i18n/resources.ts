import { UI_NAMESPACE, uiResources } from '@tillerly/ui/i18n/resources';
import { actors } from './en/actors';
import { builder } from './en/builder';
import { common } from './en/common';
import { connectors } from './en/connectors';
import { credentials } from './en/credentials';
import { delivery } from './en/delivery';
import { desktopStart } from './en/desktopStart';
import { desktopUpdate } from './en/desktopUpdate';
import { errors } from './en/errors';
import { harness } from './en/harness';
import { invitations } from './en/invitations';
import { machine } from './en/machine';
import { members } from './en/members';
import { organizationSettings } from './en/organizationSettings';
import { outcomes } from './en/outcomes';
import { overview } from './en/overview';
import { pause } from './en/pause';
import { passwords } from './en/passwords';
import { passwordResets } from './en/passwordResets';
import { permissionRequests } from './en/permissionRequests';
import { plans } from './en/plans';
import { policies } from './en/policies';
import { prompts } from './en/prompts';
import { registrations } from './en/registrations';
import { runner } from './en/runner';
import { runs } from './en/runs';
import { shell } from './en/shell';
import { signIn } from './en/signIn';
import { tickets } from './en/tickets';
import { teams } from './en/teams';
import { triage } from './en/triage';
import { workspace } from './en/workspace';
import { worktrees } from './en/worktrees';

// English is the first language: its bundle is the source every other language translates, and
// its shape is the type of every key (i18next.d.ts). Another language is a sibling of en/ whose
// namespaces `satisfies` these, so a missing key does not compile.
export const en = {
  common,
  errors,
  shell,
  overview,
  pause,
  delivery,
  triage,
  builder,
  plans,
  outcomes,
  policies,
  prompts,
  permissionRequests,
  actors,
  runs,
  workspace,
  connectors,
  credentials,
  harness,
  runner,
  machine,
  worktrees,
  members,
  invitations,
  teams,
  tickets,
  organizationSettings,
  signIn,
  registrations,
  passwordResets,
  passwords,
  desktopUpdate,
  desktopStart,
  // The interface's package's own words (D178), under the namespace its components name.
  [UI_NAMESPACE]: uiResources.en,
} as const;

export const resources = { en } as const;

export const DEFAULT_NAMESPACE = 'common';

export const LANGUAGES = Object.keys(resources) as (keyof typeof resources)[];
