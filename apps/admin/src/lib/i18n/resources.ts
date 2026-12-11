import { UI_NAMESPACE, uiResources } from '@tillerly/ui/i18n/resources';
import { common } from './en/common';
import { errors } from './en/errors';
import { invitations } from './en/invitations';
import { members } from './en/members';
import { passwords } from './en/passwords';
import { platform } from './en/platform';
import { prompts } from './en/prompts';
import { shell } from './en/shell';
import { signIn } from './en/signIn';

// English is the first language of the control panel: its bundle is the source every other language
// translates, and its shape is the type of every key (i18next.d.ts). The panel's own words (D178): a
// copy of the dashboard's where they are the same, left to diverge.
export const en = {
  common,
  errors,
  shell,
  platform,
  prompts,
  members,
  invitations,
  signIn,
  passwords,
  // The interface's package's own words, under the namespace its components name.
  [UI_NAMESPACE]: uiResources.en,
} as const;

export const resources = { en } as const;

export const DEFAULT_NAMESPACE = 'common';

export const LANGUAGES = Object.keys(resources) as (keyof typeof resources)[];
