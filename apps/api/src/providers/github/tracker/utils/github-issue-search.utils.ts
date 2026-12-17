import { Injectable } from '@nestjs/common';
import { GITHUB_REPOSITORY } from '../github-issues.constants';
import { GitHubIssuesError } from '../github-issues.errors';
import type { GitHubRepositoryRef } from '../../github.interface';
import type { GitHubIssueSource } from '../github-issues.interface';

// What GitHub's search is asked: the issues of a project's repository and its label, and the
// open epics of the repositories of a plan. Only what a qualifier cannot be broken by reaches it: a
// repository owner/name, a label and words without quotes, words without a qualifier of their own.
@Injectable()
export class GitHubIssueSearchUtils {
  // A project's issues, the most recently updated first; its label, when it has one.
  ticketsQueryOf({ repository, label }: GitHubIssueSource, includeDone: boolean): string {
    return [
      `repo:${this.repositoryOf(repository)}`,
      'is:issue',
      includeDone ? null : 'is:open',
      label === null ? null : `label:"${this.unquoted(label)}"`,
      'sort:updated-desc',
    ]
      .filter((term): term is string => term !== null)
      .join(' ');
  }

  // The open issues of the repositories whose title holds the words, the most recently updated
  // first: the epics are those of them with sub-issues.
  epicsQueryOf(repositories: readonly string[], text: string): string {
    return repositories
      .map((repository) => `repo:${this.repositoryOf(repository)}`)
      .concat(['is:issue', 'is:open'])
      .concat(this.wordsOf(text))
      .concat('sort:updated-desc')
      .join(' ');
  }

  // A project's Issues repository, as GitHub's search takes it; refused when it is not owner/name.
  repositoryOf(repository: string): string {
    if (!GITHUB_REPOSITORY.test(repository)) {
      throw new GitHubIssuesError(
        `${repository} is not a repository of GitHub: write its Issues repository owner/name`,
      );
    }
    return repository;
  }

  // A repository's owner and name, refused when it is not owner/name.
  partsOf(repository: string): GitHubRepositoryRef {
    const [owner, name] = this.repositoryOf(repository).split('/');
    return { owner, name };
  }

  private unquoted(text: string): string {
    return text.replace(/["\\]/g, '');
  }

  // The words of a search, each a word of the title: never a qualifier (repo:, is:…).
  private wordsOf(text: string): string[] {
    return this.unquoted(text)
      .split(/\s+/)
      .filter((word) => word !== '' && !word.includes(':'))
      .concat(text.trim() === '' ? [] : ['in:title']);
  }
}
