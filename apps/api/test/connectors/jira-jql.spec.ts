import { describe, expect, test } from 'vitest';
import { JiraJqlUtils } from '../../src/providers/atlassian/tracker/utils/jira-jql.utils';

// JiraJqlUtils: quotes escaped; a project with no label read by its project key alone;
// `projectTicketsJql` with each project's own label, open only, and with done included;
// `openEpicsJql` without and with a search, its operators taken out, the last word a prefix.

const jiraJql = new JiraJqlUtils();

describe('quoteJql', () => {
  test('Given a label with quotes, when quoted, then it stays one JQL string', () => {
    expect(jiraJql.quote('team "x"')).toBe('"team \\"x\\""');
  });
});

describe('projectTicketsJql', () => {
  const source = (projectKey: string, label: string | null) => ({ projectKey, label });

  test('Given the projects of one site, when their tickets are read, then each project brings its own label, open tickets only', () => {
    expect(
      jiraJql.projectTicketsJql({
        sources: [source('ACME', 'loan-application'), source('ACME', 'checkout "web"')],
        includeDone: false,
      }),
    ).toBe(
      '((project = "ACME" AND labels = "loan-application") OR (project = "ACME" AND labels = "checkout \\"web\\"")) AND issuetype != Epic AND statusCategory != Done ORDER BY updated DESC',
    );
  });

  test('Given a project with no label, when the tickets are read, then they are every ticket of its project', () => {
    expect(
      jiraJql.projectTicketsJql({
        sources: [source('PAY', null), source('ACME', 'checkout')],
        includeDone: false,
      }),
    ).toBe(
      '((project = "PAY") OR (project = "ACME" AND labels = "checkout")) AND issuetype != Epic AND statusCategory != Done ORDER BY updated DESC',
    );
  });

  test('Given Show done, when the tickets are read, then the done ones are included', () => {
    expect(jiraJql.projectTicketsJql({ sources: [source('PAY', 'svc')], includeDone: true })).toBe(
      '((project = "PAY" AND labels = "svc")) AND issuetype != Epic ORDER BY updated DESC',
    );
  });
});

describe('openEpicsJql', () => {
  test('Given the projects of one site and no search, when their epics are read, then they are the open epics of those projects, the newest first', () => {
    expect(jiraJql.openEpicsJql({ projectKeys: ['ACME', 'PAY'], text: '' })).toBe(
      'project in ("ACME", "PAY") AND issuetype = Epic AND statusCategory != Done ORDER BY updated DESC',
    );
  });

  test('Given a search with JQL operators in it, when the epics are read, then only its words are searched, the last one as a prefix', () => {
    expect(jiraJql.openEpicsJql({ projectKeys: ['ACME'], text: ' BBVA "web"-hooks* OR ~x ' })).toBe(
      'project in ("ACME") AND issuetype = Epic AND statusCategory != Done AND summary ~ "BBVA web hooks OR x*" ORDER BY updated DESC',
    );
  });
});
