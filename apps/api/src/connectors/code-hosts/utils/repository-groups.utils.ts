import { Injectable } from '@nestjs/common';
import type {
  CodeHostGroup,
  CodeHostLocation,
  PullRequest,
  RepositoryGroup,
  RepositoryPullRequests,
} from '../code-hosts.interface';
import { CodeHostReadMissing } from '../code-hosts.errors';
import { assertFound, raise } from '../../../common/assert';

// What the loops that follow pull requests read a repository at a time: the items of each repository
// on its code host — owner/repo on two code hosts is two repositories —, in the order each
// repository first comes. An item on no code host is in none.
@Injectable()
export class RepositoryGroupsUtils {
  byRepository<T extends CodeHostLocation>(items: readonly T[]): RepositoryGroup<T>[] {
    const groups = new Map<string, RepositoryGroup<T>>();
    for (const { item, codeHost, repo } of items.flatMap((item) => this.locatedOf(item))) {
      const key = JSON.stringify([codeHost, repo]);
      groups.set(key, { codeHost, repo, items: (groups.get(key)?.items ?? []).concat(item) });
    }
    return Array.from(groups.values());
  }

  // The repositories of the items by their code host, each code host read at once for a member,
  // in the order each first comes.
  byCodeHost<T extends CodeHostLocation>(items: readonly T[]): CodeHostGroup<T>[] {
    const groups = new Map<string, CodeHostGroup<T>>();
    for (const repository of this.byRepository(items)) {
      const group = groups.get(repository.codeHost);
      groups.set(repository.codeHost, {
        codeHost: repository.codeHost,
        repositories: (group?.repositories ?? []).concat(repository),
      });
    }
    return Array.from(groups.values());
  }

  // The open pull requests read for a repository; its failure thrown, as reading it alone would.
  pullRequestsOf(reads: readonly RepositoryPullRequests[], repo: string): PullRequest[] {
    const read = assertFound(
      reads.find((candidate) => candidate.repo === repo),
      () => new CodeHostReadMissing(repo),
    );
    return read.failure ? raise(read.failure) : read.pullRequests;
  }

  private locatedOf<T extends CodeHostLocation>(
    item: T,
  ): { item: T; codeHost: string; repo: string }[] {
    return item.codeHost && item.codeHostRepo
      ? [{ item, codeHost: item.codeHost, repo: item.codeHostRepo }]
      : [];
  }
}
