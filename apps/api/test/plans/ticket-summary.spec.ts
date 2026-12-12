import { describe, expect, test } from 'vitest';
import { TicketSummaryUtils } from '../../src/plans/publishing/utils/ticket-summary.utils';
import { RepositoryNameUtils } from '../../src/projects/utils/repository-name.utils';

// `TicketSummaryUtils`: a planned ticket's summary in the ship-design format, with the short name
// of its repository; an imported ticket's own title; a ticket type as its tracker's issue type.
const summaries = new TicketSummaryUtils(new RepositoryNameUtils());

describe('TicketSummaryUtils', () => {
  test('Given a planned ticket, when its summary is built, then it follows the ship-design format with the short name of the repository', () => {
    // when
    const summary = summaries.summaryOf({
      origin: 'planned',
      repoName: 'acme-loan-application-service',
      codeHostRepo: 'acme/acme-loan-application-service',
      impactedService: 'os-indexer',
      position: 1,
      title: 'add normalized keyword field',
    });

    // then
    expect(summary).toBe(
      'loan-application-service | os-indexer | T1 - add normalized keyword field',
    );
  });

  test('Given an imported ticket, when its summary is built, then it is its title as it is: no repository, service or position', () => {
    // when
    const summary = summaries.summaryOf({
      origin: 'imported',
      repoName: 'acme-loan-application-service',
      codeHostRepo: 'acme/acme-loan-application-service',
      impactedService: 'os-indexer',
      position: 1,
      title: 'Checkout fails for Klarna returns',
    });

    // then
    expect(summary).toBe('Checkout fails for Klarna returns');
  });

  test('Given a ticket type, when mapped, then it is the Jira issue type', () => {
    expect(summaries.issueTypeOf('story')).toBe('Story');
  });
});
