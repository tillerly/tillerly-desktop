import { FAKE_ACCOUNT, FAKE_BRANCHES, FAKE_REPOSITORIES, REFUSED_TOKEN } from './vendors.constants';
import type { FakeAnswer, FakeComment, FakePullRequest } from './vendors.interface';
import type { OpenReads } from './open-reads';

// When the fake repositories and branches were last updated: one minute apart, the first the newest,
// as Bitbucket sorts them (sort=-updated_on, sort=-target.date).
const NEWEST = Date.parse('2026-11-01T12:00:00Z');
const minutesBefore = (index: number): string => new Date(NEWEST - index * 60_000).toISOString();

// A query's quoted value, as BitbucketQueryUtils writes it: name ~ "x", source.branch.name = "x".
const quotedOf = (query: string | null): string | null =>
  query?.match(/"((?:[^"\\]|\\.)*)"/)?.[1]?.replace(/\\(.)/g, '$1') ?? null;

const ok = (body: object): FakeAnswer => ({ status: 200, body });
const notFound = (): FakeAnswer => ({ status: 404, body: { error: { message: 'Not found' } } });

// One page of Bitbucket's paginated answers; `next` only says there is one more, the clients read
// nothing else of it for these lists.
const pageOf = <T>(items: readonly T[], page: number, pagelen: number): object => {
  const values = items.slice((page - 1) * pagelen, page * pagelen);
  return page * pagelen < items.length
    ? { values, next: `https://bitbucket.invalid/next?page=${page + 1}` }
    : { values };
};

// Bitbucket Cloud's API as the BitbucketClient reads it, with the fake's repositories, branches, pull
// requests and comments: enough for the connection test, the import, the base branch, the pull
// request sync and the review listener.
export class FakeBitbucket {
  constructor(private readonly openReads: OpenReads) {}

  private pullRequests: FakePullRequest[] = [];
  private comments: FakeComment[] = [];

  reset(): void {
    this.pullRequests = [];
    this.comments = [];
  }

  // A pull request added, or replaced by its repository and id.
  putPullRequest(pullRequest: FakePullRequest): void {
    this.pullRequests = [
      ...this.pullRequests.filter(
        (each) => each.repo !== pullRequest.repo || each.id !== pullRequest.id,
      ),
      pullRequest,
    ];
  }

  addComment(comment: FakeComment): void {
    this.comments = [...this.comments, comment];
  }

  answer(path: string, search: URLSearchParams, authorization: string | undefined): FakeAnswer {
    if (!this.accepts(authorization)) {
      return { status: 401, body: { error: { message: 'Unauthorized' } } };
    }
    const routes: [RegExp, (match: RegExpMatchArray) => FakeAnswer][] = [
      [/^\/user$/, () => ok(FAKE_ACCOUNT)],
      [/^\/repositories$/, () => this.repositories(search)],
      [/^\/repositories\/([^/]+\/[^/]+)$/, ([, repo]) => this.repository(repo)],
      [/^\/repositories\/([^/]+\/[^/]+)\/refs\/branches$/, () => this.branches(search)],
      [/^\/repositories\/([^/]+\/[^/]+)\/refs\/branches\/(.+)$/, ([, , name]) => this.branch(name)],
      [
        /^\/repositories\/([^/]+\/[^/]+)\/pullrequests$/,
        ([, repo]) => this.pullRequestsOf(repo, search, authorization),
      ],
      [
        /^\/repositories\/([^/]+\/[^/]+)\/pullrequests\/(\d+)$/,
        ([, repo, id]) => this.pullRequest(repo, Number(id)),
      ],
      [
        /^\/repositories\/([^/]+\/[^/]+)\/pullrequests\/(\d+)\/comments$/,
        ([, repo, id]) => this.commentsOf(repo, Number(id), search),
      ],
      [
        /^\/repositories\/([^/]+\/[^/]+)\/commit\/([^/]+)$/,
        ([, , hash]) => ok({ hash: hash.padEnd(40, '0') }),
      ],
    ];
    const decoded = decodeURIComponent(path);
    for (const [pattern, route] of routes) {
      const match = decoded.match(pattern);
      if (match) {
        return route(match);
      }
    }
    return notFound();
  }

  // Basic authentication, as the bitbucket connector sends its username and token.
  private accepts(authorization: string | undefined): boolean {
    const [scheme, encoded] = (authorization ?? '').split(' ');
    const token = Buffer.from(encoded ?? '', 'base64')
      .toString('utf8')
      .split(':')
      .slice(1)
      .join(':');
    return scheme === 'Basic' && token !== '' && token !== REFUSED_TOKEN;
  }

  private repositories(search: URLSearchParams): FakeAnswer {
    const named = quotedOf(search.get('q')) ?? '';
    const repositories = FAKE_REPOSITORIES.map((slug, index) => ({ slug, index })).filter(
      ({ slug }) => slug.split('/')[1].includes(named),
    );
    return ok(
      pageOf(
        repositories.map(({ slug, index }) => this.repositoryView(slug, index)),
        Number(search.get('page') ?? 1),
        Number(search.get('pagelen') ?? 10),
      ),
    );
  }

  private repository(slug: string): FakeAnswer {
    const index = FAKE_REPOSITORIES.indexOf(slug);
    return index < 0 ? notFound() : ok(this.repositoryView(slug, index));
  }

  private repositoryView(slug: string, index: number): object {
    return {
      full_name: slug,
      mainbranch: { name: 'main' },
      updated_on: minutesBefore(index),
      is_private: true,
    };
  }

  private branches(search: URLSearchParams): FakeAnswer {
    const named = quotedOf(search.get('q')) ?? '';
    const branches = FAKE_BRANCHES.map((name, index) => ({
      name,
      target: { date: minutesBefore(index) },
    })).filter(({ name }) => name.includes(named));
    return ok(
      pageOf(branches, Number(search.get('page') ?? 1), Number(search.get('pagelen') ?? 10)),
    );
  }

  // One branch by its name (D136): the fake's branches, the same in every repository.
  private branch(name: string): FakeAnswer {
    const index = FAKE_BRANCHES.indexOf(name);
    return index < 0 ? notFound() : ok({ name, target: { date: minutesBefore(index) } });
  }

  private pullRequestsOf(
    repo: string,
    search: URLSearchParams,
    authorization: string | undefined,
  ): FakeAnswer {
    const states = search.getAll('state');
    const query = search.get('q');
    const named = quotedOf(query);
    // The branch they come from, or the one they go to (D136), as the query names it.
    const into = query?.startsWith('destination.') ? named : null;
    const branch = into === null ? named : null;
    // The open ones of the repository, as the watch reads them: a read of each repository.
    if (query === null && states.includes('OPEN')) {
      this.openReads.record('bitbucket', [repo], authorization);
    }
    const found = this.pullRequests
      .filter((each) => each.repo === repo)
      .filter((each) => states.length === 0 || states.includes(each.state))
      .filter((each) => branch === null || each.branch === branch)
      .filter((each) => into === null || (each.destination ?? 'main') === into)
      .sort((a, b) => b.createdOn.localeCompare(a.createdOn));
    return ok({ values: found.map((each) => this.pullRequestView(each)) });
  }

  private pullRequest(repo: string, id: number): FakeAnswer {
    const found = this.pullRequests.find((each) => each.repo === repo && each.id === id);
    return found ? ok(this.pullRequestView(found)) : notFound();
  }

  private pullRequestView(pullRequest: FakePullRequest): object {
    return {
      id: pullRequest.id,
      title: pullRequest.title,
      state: pullRequest.state,
      source: {
        branch: { name: pullRequest.branch },
        repository: { full_name: pullRequest.fork ?? pullRequest.repo },
        commit: { hash: pullRequest.headCommit },
      },
      destination: {
        branch: { name: pullRequest.destination ?? 'main' },
        repository: { full_name: pullRequest.repo },
      },
      author: { display_name: 'A developer', ...FAKE_ACCOUNT },
      created_on: pullRequest.createdOn,
      updated_on: pullRequest.createdOn,
    };
  }

  // The comments of a pull request, oldest first; `q=id > N` keeps the newer ones, as Bitbucket does.
  private commentsOf(repo: string, id: number, search: URLSearchParams): FakeAnswer {
    const after = Number(search.get('q')?.match(/id > (\d+)/)?.[1] ?? 0);
    const found = this.comments
      .filter((each) => each.repo === repo && each.pullRequestId === id && each.id > after)
      .sort((a, b) => a.id - b.id);
    return ok({
      values: found.map((each) => ({
        id: each.id,
        content: { raw: each.content },
        user: { display_name: each.author, uuid: `{${each.author}}`, account_id: each.author },
        created_on: each.createdOn,
      })),
    });
  }
}
