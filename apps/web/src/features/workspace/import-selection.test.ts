import { MAX_IMPORT } from '@tillerly/contracts/projects/projects.constants';
import { describe, expect, test } from 'vitest';
import { connectorView } from '@/mocks/fixtures/workspace';
import {
  codeHostConnectorPathOf,
  DEFAULT_CODE_HOST,
  factsLineOf,
  hasCodeHostChoice,
  importBodyOf,
  importSubmitOf,
  listedNameOf,
  isChecked,
  isPickable,
  noRepositoryOf,
  shownCodeHostOf,
  toggled,
} from './import-selection';

// What the import dialog lets be checked and sends: a repository already the member's checked and
// locked, no more than one import takes, a toggle; the body with the code host shown, none before
// it is known, and the button's words; the code host shown and whether one is to be chosen; the
// empty list's words; a repository's facts, only those the code host names; where a refusal sends the
// member.
const ledger = { slug: 'acme/ledger', projectId: null };
const mine = { slug: 'acme/worker', projectId: 'project-worker' };
const full = new Set(Array.from({ length: MAX_IMPORT }, (_, index) => `acme/r${index}`));

describe('What the import dialog lets the member check', () => {
  test('Given a repository already theirs, then it is checked and cannot be picked', () => {
    expect(isChecked(mine, new Set())).toBe(true);
    expect(isPickable(mine, new Set())).toBe(false);
  });

  test('Given as many checked as one import takes, then another cannot be picked, and a checked one can still be unchecked', () => {
    expect(isPickable(ledger, full)).toBe(false);
    expect(isPickable({ slug: 'acme/r0', projectId: null }, full)).toBe(true);
  });

  test('Given a slug, when it is toggled twice, then it is checked, then not', () => {
    const once = toggled(new Set(), 'acme/ledger');
    expect(Array.from(once)).toEqual(['acme/ledger']);
    expect(Array.from(toggled(once, 'acme/ledger'))).toEqual([]);
  });

  test('Given nothing checked, then there is no body and the button says Import; with two, it counts them, on the code host shown; none before it is known', () => {
    expect(importBodyOf(new Set(), 'bitbucket')).toBeNull();
    expect(importSubmitOf(new Set())).toEqual({ key: 'import.submit', values: {} });
    const two = new Set(['acme/a', 'acme/b']);
    expect(importBodyOf(two, 'github')).toEqual({
      codeHost: 'github',
      repositories: ['acme/a', 'acme/b'],
    });
    expect(importBodyOf(two, DEFAULT_CODE_HOST)).toBeNull();
    expect(importSubmitOf(two)).toEqual({ key: 'import.submitCount', values: { count: 2 } });
  });

  test('Given the choices the API answered, then the code host shown is the one chosen, else the one it read; a choice is offered with more than one', () => {
    const bitbucket = { key: 'bitbucket', name: 'Bitbucket', state: 'working' } as const;
    const one = { codeHost: 'bitbucket', codeHosts: [bitbucket] };
    const two = {
      codeHost: 'bitbucket',
      codeHosts: [bitbucket, { key: 'github', name: 'GitHub', state: 'failing' } as const],
    };
    expect(shownCodeHostOf(DEFAULT_CODE_HOST, two)).toBe('bitbucket');
    expect(shownCodeHostOf('github', two)).toBe('github');
    expect(shownCodeHostOf(DEFAULT_CODE_HOST, null)).toBe(DEFAULT_CODE_HOST);
    expect(hasCodeHostChoice(one)).toBe(false);
    expect(hasCodeHostChoice(two)).toBe(true);
    expect(hasCodeHostChoice(null)).toBe(false);
    // The list's title names the code host shown, once the choices are read (D229).
    expect(listedNameOf(two, 'github')).toBe('GitHub');
    expect(listedNameOf(two, 'bitbucket')).toBe('Bitbucket');
    expect(listedNameOf(null, 'bitbucket')).toBeNull();
  });

  test('Given a search or none, then the empty list says which', () => {
    expect(noRepositoryOf('')).toEqual({ key: 'import.empty.none', values: {} });
    expect(noRepositoryOf('pay')).toEqual({ key: 'import.empty.query', values: { query: 'pay' } });
  });

  test('Given a repository with no main branch, or no date, then only what the code host names is said', () => {
    const updated = (iso: string) => `updated ${iso}`;
    expect(factsLineOf({ mainBranch: 'main', updatedOn: '2026-10-08' }, updated)).toBe(
      'main · updated 2026-10-08',
    );
    expect(factsLineOf({ mainBranch: null, updatedOn: '2026-10-08' }, updated)).toBe(
      'updated 2026-10-08',
    );
    expect(factsLineOf({ mainBranch: 'main', updatedOn: null }, updated)).toBe('main');
  });
});

describe('Where a refusal of the import sends the member', () => {
  const jira = connectorView({ id: 'connector-jira', key: 'jira', group: 'tickets' });
  const bitbucket = connectorView({
    id: 'connector-bitbucket',
    key: 'bitbucket',
    group: 'code_host',
  });
  const github = connectorView({ id: 'connector-github', key: 'github', group: 'code_host' });

  test('Given the code host it read, then none, then no connector read yet, when the link is made, then that code host’s connector, the first code host’s — never a tracker’s —, else Connectors', () => {
    expect(codeHostConnectorPathOf([jira, bitbucket, github], 'github')).toBe(
      '/settings/connectors/connector-github',
    );
    expect(codeHostConnectorPathOf([jira, bitbucket, github], DEFAULT_CODE_HOST)).toBe(
      '/settings/connectors/connector-bitbucket',
    );
    expect(codeHostConnectorPathOf(undefined, DEFAULT_CODE_HOST)).toBe('/settings/connectors');
  });
});
