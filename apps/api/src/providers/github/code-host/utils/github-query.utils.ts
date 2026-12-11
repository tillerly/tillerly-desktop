import { Injectable } from '@nestjs/common';
import { GITHUB_OPEN_PAGE } from '../github.constants';
import { OPEN_PULL_REQUESTS_SELECTION } from '../github-queries.constants';
import type { GitHubQuery } from '../../github.interface';

// The GraphQL queries whose shape depends on what they read.
@Injectable()
export class GitHubQueryUtils {
  // The open pull requests of several repositories in one query: one alias per
  // repository, r0, r1…, in their order, each with its owner and its name as variables.
  openPullRequestsOf(slugs: readonly string[]): GitHubQuery {
    const parts = slugs.map((slug) => this.partsOf(slug));
    const declared = parts.map((_, index) => `$o${index}: String!, $n${index}: String!`);
    const aliases = parts.map(
      (_, index) =>
        `r${index}: repository(owner: $o${index}, name: $n${index}) { ${OPEN_PULL_REQUESTS_SELECTION} }`,
    );
    const first: [string, string | number][] = [['first', GITHUB_OPEN_PAGE]];
    const repositories = parts.flatMap(({ owner, name }, index): [string, string][] => [
      [`o${index}`, owner],
      [`n${index}`, name],
    ]);
    return {
      query: `query($first: Int!, ${declared.join(', ')}) {\n  ${aliases.join('\n  ')}\n}`,
      variables: Object.fromEntries(first.concat(repositories)),
    };
  }

  // The alias a repository is read under, by its place among the slugs.
  aliasOf(index: number): string {
    return `r${index}`;
  }

  // The owner and the name of a repository's slug, owner/name.
  partsOf(slug: string): { owner: string; name: string } {
    const at = slug.indexOf('/');
    return at === -1
      ? { owner: slug, name: '' }
      : { owner: slug.slice(0, at), name: slug.slice(at + 1) };
  }
}
