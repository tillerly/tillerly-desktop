import { FAKE_ACCOUNT, FAKE_ISSUES, REFUSED_TOKEN } from './vendors.constants';
import type { FakeAnswer, FakeIssue, FakeJiraSearch } from './vendors.interface';

const ok = (body: object): FakeAnswer => ({ status: 200, body });
const notFound = (): FakeAnswer => ({
  status: 404,
  body: { errorMessages: ['Issue does not exist or you do not have permission to see it.'] },
});

// One project of the JQL the Jira adapter writes (JiraJqlUtils.projectTicketsJql): its key, and the
// label that narrows it when it has one.
const PROJECT_CLAUSE = /project = "((?:[^"\\]|\\.)*)"(?: AND labels = "((?:[^"\\]|\\.)*)")?/g;

interface FakeFilter {
  projectKey: string;
  label: string | undefined;
}

// Jira Cloud's REST API as the JiraClient reads it, with the fake's issues: enough for the
// connection test, the Builder's list (one page, filtered by the projects' keys and labels as Jira
// would) and the reads of Start.
export class FakeJira {
  answer(
    method: string,
    path: string,
    authorization: string | undefined,
    body: FakeJiraSearch,
  ): FakeAnswer {
    if (!this.accepts(authorization)) {
      return { status: 401, body: { errorMessages: ['Unauthorized'] } };
    }
    const routes: [string, RegExp, (match: RegExpMatchArray) => FakeAnswer][] = [
      [
        'GET',
        /^\/rest\/api\/3\/myself$/,
        () => ok({ accountId: FAKE_ACCOUNT.account_id, displayName: 'E2E Developer' }),
      ],
      // No Jira Software: no sprint field, no story points.
      ['GET', /^\/rest\/api\/3\/field$/, () => ok([])],
      ['POST', /^\/rest\/api\/3\/search\/jql$/, () => this.search(body.jql ?? '')],
      ['GET', /^\/rest\/api\/3\/issue\/([^/]+)\/comment$/, () => ok({ comments: [] })],
      ['GET', /^\/rest\/api\/3\/issue\/([^/]+)$/, ([, key]) => this.issue(key)],
    ];
    const decoded = decodeURIComponent(path);
    for (const [routeMethod, pattern, route] of routes) {
      const match = decoded.match(pattern);
      if (match && routeMethod === method) {
        return route(match);
      }
    }
    return notFound();
  }

  // Basic authentication, as the jira connector sends its email and token.
  private accepts(authorization: string | undefined): boolean {
    const [scheme, encoded] = (authorization ?? '').split(' ');
    const token = Buffer.from(encoded ?? '', 'base64')
      .toString('utf8')
      .split(':')
      .slice(1)
      .join(':');
    return scheme === 'Basic' && token !== '' && token !== REFUSED_TOKEN;
  }

  // The issues one of the JQL's projects reads, in one last page.
  private search(jql: string): FakeAnswer {
    const filters: FakeFilter[] = [...jql.matchAll(PROJECT_CLAUSE)].map(
      ([, projectKey, label]) => ({
        projectKey,
        label,
      }),
    );
    const found = FAKE_ISSUES.filter((issue) =>
      filters.some(
        ({ projectKey, label }) =>
          issue.projectKey === projectKey && (label === undefined || issue.labels.includes(label)),
      ),
    );
    return ok({ issues: found.map((issue) => this.issueView(issue)), isLast: true });
  }

  private issue(key: string): FakeAnswer {
    const found = FAKE_ISSUES.find((issue) => issue.key === key);
    return found ? ok(this.issueView(found)) : notFound();
  }

  private issueView(issue: FakeIssue): object {
    return {
      key: issue.key,
      fields: {
        summary: issue.summary,
        status: { name: 'To Do', statusCategory: { key: 'new' } },
        issuetype: { name: 'Bug' },
        priority: { name: 'Medium' },
        assignee: issue.assignedToMe
          ? { accountId: FAKE_ACCOUNT.account_id, displayName: 'E2E Developer' }
          : null,
        labels: issue.labels,
        components: [],
        project: { key: issue.projectKey },
        parent: null,
        updated: issue.updated,
        description: null,
      },
    };
  }
}
