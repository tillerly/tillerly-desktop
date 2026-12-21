import { describe, expect, test } from 'vitest';
import {
  enabledBody,
  folderBody,
  projectBody,
  projectEditsChanged,
  projectFormChanged,
  projectFormOf,
  ticketFilterOf,
  projectFieldIssuesOf,
  withProjectEdits,
  type ProjectEdits,
} from './form';
import { withField } from '@/lib/form/use-edits';
import {
  ATLASSIAN_DOCS,
  DATADOG_LOGS,
  JIRA_TICKETS,
  projectView,
} from '@/mocks/fixtures/workspace';

// The bodies of the Projects page and the project's form, without a DOM: the folder trimmed,
// emptied as `null`; enabled alone; the whole configuration, a role left empty as none and the
// triage off without logs; a base branch, a page not https refused by the contract by name, a
// missing project key sent as none; the filter in words; the form's values and the member's edits
// over the project — a field edited wins, the others follow what is read, the default branch
// followed again an edit of `null`, an edit typed back no change.
describe('the workspace bodies', () => {
  test('Given a folder with spaces around it, when it is saved, then the trimmed path is sent', () => {
    expect(folderBody(' /Users/you/projects ')).toEqual({ reposRoot: '/Users/you/projects' });
  });

  test('Given an emptied folder, when it is saved, then null is sent: no folder', () => {
    expect(folderBody('')).toEqual({ reposRoot: null });
  });
});

describe('the project bodies', () => {
  test('Given a project switched on, when the body is built, then only enabled is sent', () => {
    expect(enabledBody(true)).toEqual({ enabled: true });
  });

  test('Given a project with its tickets, when its form opens, then it holds what the project chose', () => {
    expect(projectFormOf(projectView({ chosenBaseBranch: 'master' }))).toEqual({
      chosenBaseBranch: 'master',
      ticketsConnectorId: 'connector-jira',
      projectKey: 'PAYX',
      label: '',
      documentationId: '',
      adrLocation: '',
      domainLocation: '',
      logsId: '',
      followComments: true,
    });
  });

  test('Given every role chosen, when the form is saved, then the connectors, the documentation’s pages and the comments are sent, trimmed, an empty label and an empty page as none, and the triage’s schedule is left as it is', () => {
    const values = withProjectEdits(
      projectView({
        connectors: { tickets: JIRA_TICKETS, documentation: ATLASSIAN_DOCS, logs: DATADOG_LOGS },
      }),
      {
        projectKey: ' PAYX ',
        adrLocation: ' https://acme.atlassian.net/wiki/spaces/ENG/pages/42 ',
        domainLocation: '',
      },
    );

    expect(projectBody(values)).toEqual({
      ok: true,
      body: {
        chosenBaseBranch: null,
        connectors: {
          tickets: { connectorId: 'connector-jira', projectKey: 'PAYX', label: null },
          documentation: {
            connectorId: 'connector-atlassian',
            adrLocation: 'https://acme.atlassian.net/wiki/spaces/ENG/pages/42',
            domainLocation: null,
          },
          logs: { connectorId: 'connector-datadog' },
        },
        followComments: true,
      },
    });
  });

  test('Given no connector in a role, when the form is saved, then that role is sent as none, and without logs the triage is turned off in the same write', () => {
    const values = withProjectEdits(projectView(), { ticketsConnectorId: '' });

    expect(projectBody(values)).toEqual({
      ok: true,
      body: {
        chosenBaseBranch: null,
        connectors: { tickets: null, documentation: null, logs: null },
        triage: { everyHours: null },
        followComments: true,
      },
    });
  });

  test('Given a base branch git would not take, when the form is saved, then the contract refuses it by its name', () => {
    const values = withProjectEdits(projectView(), { chosenBaseBranch: '--orphan' });

    const result = projectBody(values);

    expect(result.ok ? [] : Array.from(result.invalid)).toEqual(['chosenBaseBranch']);
  });

  test('Given a page of the documentation that is not an https URL, when the form is saved, then the contract refuses it by its name', () => {
    const values = withProjectEdits(
      projectView({ connectors: { tickets: null, documentation: ATLASSIAN_DOCS, logs: null } }),
      { adrLocation: 'http://acme.atlassian.net/wiki/x/42', domainLocation: 'javascript:alert(1)' },
    );

    const result = projectBody(values);

    expect(result.ok ? [] : Array.from(result.invalid)).toEqual(['adrLocation', 'domainLocation']);
  });

  test('Given a tickets connector with no project key, when the form is saved, then it is sent as none: the API reads the repository’s own issues, or nothing', () => {
    const view = projectView({
      connectors: { tickets: JIRA_TICKETS, documentation: null, logs: DATADOG_LOGS },
    });
    const values = projectFormOf(view);
    values.projectKey = '  ';

    const result = projectBody(values);

    expect(result.ok && result.body.connectors?.tickets?.projectKey).toBeNull();
  });
});

describe('ticketFilterOf', () => {
  test('Given a project key and a label, when the filter is said, then it names both; with no label, the key only; with no key or no connector, nothing', () => {
    const view = projectView();
    const values = projectFormOf(view);

    expect(ticketFilterOf(withProjectEdits(view, { label: ' checkout ' }))).toEqual({
      key: 'configure.filter.withLabel',
      values: { projectKey: 'PAYX', label: 'checkout' },
    });
    expect(ticketFilterOf(values)).toEqual({
      key: 'configure.filter.withoutLabel',
      values: { projectKey: 'PAYX', label: '' },
    });
    expect(ticketFilterOf(withProjectEdits(view, { projectKey: '' }))).toBeNull();
    expect(ticketFilterOf(withProjectEdits(view, { ticketsConnectorId: '' }))).toBeNull();
  });

  test.each([
    { field: 'a key of two words', edits: { projectKey: 'acme; drop' } },
    { field: 'a label longer than the contract takes', edits: { label: 'x'.repeat(256) } },
  ])(
    'Given $field, when the filter is said, then nothing: it never repeats what is refused',
    ({ edits }) => {
      expect(ticketFilterOf(withProjectEdits(projectView(), edits))).toBeNull();
    },
  );
});

describe('projectFieldIssuesOf', () => {
  test.each([
    { ticketsKey: 'projectKey' as const, key: 'workspace:invalid.projectKey.projectKey' },
    { ticketsKey: 'repository' as const, key: 'workspace:invalid.projectKey.repository' },
    { ticketsKey: 'projectPath' as const, key: 'workspace:invalid.projectKey.projectPath' },
  ])(
    "Given a Tickets connector reading its tickets by $ticketsKey, when the tracker's project is refused, then it is said in that tracker's words",
    ({ ticketsKey, key }) => {
      expect(projectFieldIssuesOf(ticketsKey).projectKey.key).toBe(key);
    },
  );
});

// A form nobody touched yet.
const NO_EDITS: ProjectEdits = {};

describe('the edits of a project’s form', () => {
  test('Given no edit, when the form is read, then it says what the project holds, and nothing changed', () => {
    const view = projectView();

    expect(withProjectEdits(view, NO_EDITS)).toEqual(projectFormOf(view));
    expect(projectFormChanged(view, projectFormOf(view))).toBe(false);
    expect(projectEditsChanged(view, NO_EDITS)).toBe(false);
  });

  test('Given a field edited, when the form is read, then that field is the edit, the others follow the project as it is read again', () => {
    const edits = withField(NO_EDITS, 'label', 'checkout');
    const read = projectView({ followComments: false });

    expect(withProjectEdits(read, edits)).toMatchObject({
      label: 'checkout',
      followComments: false,
    });
    expect(projectEditsChanged(read, edits)).toBe(true);
    expect(NO_EDITS).toEqual({});
  });

  test('Given the default branch followed again on a project whose member chose one, when the form is read, then the edit is null — not none —, and it is a change', () => {
    const chosen = projectView({ chosenBaseBranch: 'release/9' });
    const edits = withField(NO_EDITS, 'chosenBaseBranch', null);

    expect(withProjectEdits(chosen, edits).chosenBaseBranch).toBeNull();
    expect(projectEditsChanged(chosen, edits)).toBe(true);
  });

  test('Given an edit typed back to what is saved, when it is asked, then it is no change; and no project has none', () => {
    const view = projectView();

    expect(projectEditsChanged(view, withField(NO_EDITS, 'projectKey', 'PAYX'))).toBe(false);
    expect(projectEditsChanged(null, withField(NO_EDITS, 'label', 'checkout'))).toBe(false);
  });
});
