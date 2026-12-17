import { Injectable } from '@nestjs/common';
import { assertFound } from '../../../../common/assert';
import { TicketKeyRefused } from '../../../../connectors/trackers/trackers.errors';
import { GITHUB_ISSUE_KEY } from '../github-issues.constants';
import type { GitHubIssueKey } from '../github-issues.interface';

// An issue's key, GitHub's own reference to an issue of a repository: owner/repo#12.
@Injectable()
export class GitHubIssueKeyUtils {
  keyOf(repository: string, number: number): string {
    return `${repository}#${number}`;
  }

  // The parts of a key; refused when it is not an issue's.
  partsOf(key: string): GitHubIssueKey {
    const match = assertFound(
      GITHUB_ISSUE_KEY.exec(key),
      () => new TicketKeyRefused(key, 'GitHub', 'owner/repo#12'),
    );
    return { owner: match[1], name: match[2], number: Number(match[3]) };
  }

  // The segment of the issue's branch: its repository's name and its number, fix/shop-12.
  branchSegmentOf(key: string): string {
    const { name, number } = this.partsOf(key);
    return `${name}-${number}`;
  }
}
