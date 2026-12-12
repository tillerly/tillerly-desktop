import { describe, expect, test } from 'vitest';
import type { RepositoryRule } from '../../src/projects/projects.interface';
import { RepositoryMatchUtils } from '../../src/projects/utils/repository-match.utils';

// The repository rule (D132), `RepositoryMatchUtils.matchesOf`: a ticket of a project key can start
// in every project of it, the one whose label it carries first and read, ignoring case; a mistyped
// label's project still offered, not read; a filter by the project key alone reads every ticket of
// it; a ticket of another project key, or of none, starts in none; each part keeps the order of the
// rules.
const matches = new RepositoryMatchUtils();

const rule = (name: string, projectKey: string, label: string | null = null): RepositoryRule => ({
  id: name,
  name,
  projectKey,
  label,
});

// What a rule reads of a ticket: its project's key, and its labels (none unless said).
interface TicketFacts {
  projectKey: string | null;
  labels?: string[];
}

const matched = (ticket: TicketFacts, rules: RepositoryRule[]): [string, boolean][] =>
  matches
    .matchesOf({ ticket: { labels: [], ...ticket }, rules })
    .map(({ rule: { name }, read }) => [name, read]);

describe('RepositoryMatchUtils.matchesOf: a ticket starts in the projects of its tracker’s project, read by those whose label it carries (D132)', () => {
  test('Given projects filtered by a label, when a ticket of their project carries one, then it can start in both, the one whose filter reads it first, ignoring case', () => {
    const rules = [
      rule('orders', 'ACME', 'repo-orders'),
      rule('payments', 'ACME', 'repo-payments'),
    ];

    expect(matched({ projectKey: 'ACME', labels: ['team-a', 'Repo-Payments'] }, rules)).toEqual([
      ['payments', true],
      ['orders', false],
    ]);
  });

  test('Given a project whose label is on no ticket — a mistyped one —, when a ticket of its project is matched, then it can still start there, not read', () => {
    const rules = [rule('api', 'ACME', 'team-pay'), rule('merchants', 'ACME', 'tam-pay')];

    expect(matched({ projectKey: 'ACME', labels: ['team-pay'] }, rules)).toEqual([
      ['api', true],
      ['merchants', false],
    ]);
  });

  test('Given a project filtered by its project key alone, when any ticket of that project is matched, then its filter reads it', () => {
    expect(matched({ projectKey: 'acme ' }, [rule('checkout', 'ACME')])).toEqual([
      ['checkout', true],
    ]);
  });

  test('Given a ticket of another tracker’s project, or of none, when matched, then it can start in no project, whatever its labels', () => {
    const rules = [rule('checkout', 'ACME', 'checkout'), rule('web', 'WEB')];

    expect(matched({ projectKey: 'PAY', labels: ['checkout'] }, rules)).toEqual([]);
    expect(matched({ projectKey: null, labels: ['checkout'] }, rules)).toEqual([]);
  });

  test('Given several projects whose filters read a ticket and others that do not, when matched, then each part keeps the order of the rules', () => {
    expect(
      matched({ projectKey: 'ACME', labels: ['checkout'] }, [
        rule('a-other', 'ACME', 'web'),
        rule('checkout', 'ACME', 'checkout'),
        rule('b-other', 'ACME', 'mobile'),
        rule('monolith', 'ACME'),
      ]),
    ).toEqual([
      ['checkout', true],
      ['monolith', true],
      ['a-other', false],
      ['b-other', false],
    ]);
  });
});
