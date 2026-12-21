import { MAX_IMPORT } from '@tillerly/contracts/projects/projects.constants';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { CONNECTORS_PATH, connectorPath } from '@/lib/pages/paths/connectors';
import type {
  ImportBody,
  ImportablePage,
  ImportableRepositoryView,
} from '@tillerly/contracts/projects/projects.types';
import { importBodySchema } from '@tillerly/contracts/projects/projects.validators';
import type { CodeHostChoiceState } from '@tillerly/contracts/connectors/code-hosts/code-hosts.types';
import type { GroupKey } from '@/lib/i18n/keys';

// What the import dialog lets the member check, and what it sends.
//
// One already theirs is shown checked and cannot be unchecked; no more than one import takes can be
// checked.
export const isPickable = (
  repository: Pick<ImportableRepositoryView, 'slug' | 'projectId'>,
  selected: ReadonlySet<string>,
): boolean =>
  repository.projectId === null && (selected.has(repository.slug) || selected.size < MAX_IMPORT);

export const isChecked = (
  repository: Pick<ImportableRepositoryView, 'slug' | 'projectId'>,
  selected: ReadonlySet<string>,
): boolean => repository.projectId !== null || selected.has(repository.slug);

export const toggled = (selected: ReadonlySet<string>, slug: string): Set<string> => {
  const next = new Set(selected);
  if (!next.delete(slug)) {
    next.add(slug);
  }
  return next;
};

// No code host chosen: the API reads the first the member has a credential on whose last test
// passed or never ran, else the first (D229).
export const DEFAULT_CODE_HOST = '';

// The code hosts an import may read, and the one the API read when none was chosen.
export type ImportChoices = Pick<ImportablePage, 'codeHost' | 'codeHosts'>;

export const importChoicesOf = (page: ImportablePage | undefined): ImportChoices | null =>
  page ? { codeHost: page.codeHost, codeHosts: page.codeHosts } : null;

// Where a refusal of the import sends the member: the connector of the code host it read, else the
// first code host Connectors lists — the group of the code hosts, none being chosen —; Connectors
// itself until the connectors are read.
export const codeHostConnectorPathOf = (
  connectors: readonly ConnectorView[] | undefined,
  codeHost: string,
): string => {
  const codeHosts = (connectors ?? []).filter(({ group }) => group === 'code_host');
  const target = codeHosts.find(({ key }) => key === codeHost) ?? codeHosts.at(0);
  return target === undefined ? CONNECTORS_PATH : connectorPath(target.id);
};

// The code host the list shows: the one chosen, else the one the API read when none was; '' until it
// answered.
export const shownCodeHostOf = (chosen: string, choices: ImportChoices | null): string =>
  chosen || (choices?.codeHost ?? DEFAULT_CODE_HOST);

// How each code host's last test went, as its choice says it beside its name (D229).
export const CHOICE_STATE: Record<CodeHostChoiceState, GroupKey<'workspace', 'import.state'>> = {
  working: 'import.state.working',
  untested: 'import.state.untested',
  failing: 'import.state.failing',
};

// The name of the code host the list shows, for its title; null until the choices are read.
export const listedNameOf = (choices: ImportChoices | null, shown: string): string | null =>
  choices?.codeHosts.find(({ key }) => key === shown)?.name ?? null;

// Whether the member chooses the code host: only when they have a credential on more than one.
export const hasCodeHostChoice = (choices: ImportChoices | null): choices is ImportChoices =>
  (choices?.codeHosts.length ?? 0) > 1;

// The body of the import, parsed by the contract's own schema: null with nothing checked, or before
// the code host it reads is known.
export const importBodyOf = (
  selected: ReadonlySet<string>,
  codeHost: string,
): ImportBody | null => {
  const parsed = importBodySchema.safeParse({ codeHost, repositories: Array.from(selected) });
  return parsed.success ? parsed.data : null;
};

export interface ImportSentence {
  key: GroupKey<'workspace', 'import'>;
  values: { count?: number; query?: string };
}

// The word of the import button: the count once something is checked.
export const importSubmitOf = (selected: ReadonlySet<string>): ImportSentence =>
  selected.size === 0
    ? { key: 'import.submit', values: {} }
    : { key: 'import.submitCount', values: { count: selected.size } };

// What an empty list says: no match for a search, or nothing the credential reads.
export const noRepositoryOf = (query: string): ImportSentence =>
  query === ''
    ? { key: 'import.empty.none', values: {} }
    : { key: 'import.empty.query', values: { query } };

// Its main branch and when it last changed, each when the code host names it.
export const factsLineOf = (
  { mainBranch, updatedOn }: Pick<ImportableRepositoryView, 'mainBranch' | 'updatedOn'>,
  updated: (iso: string) => string,
): string =>
  [mainBranch, updatedOn === null ? null : updated(updatedOn)]
    .filter((part): part is string => part !== null)
    .join(' · ');
