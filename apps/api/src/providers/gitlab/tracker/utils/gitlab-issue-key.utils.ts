import { Injectable } from '@nestjs/common';
import { assertFound } from '../../../../common/assert';
import { GITLAB_ISSUE_KEY } from '../gitlab-issues.constants';
import { GitLabIssuesError } from '../gitlab-issues.errors';
import type { GitLabIssueKey } from '../gitlab-issues.interface';
import { GitLabProjectPathUtils } from './gitlab-project-path.utils';

// An issue's key, GitLab's own reference to an issue of a project: group/subgroup/project#12.
@Injectable()
export class GitLabIssueKeyUtils {
  constructor(private readonly projects: GitLabProjectPathUtils) {}

  // The parts of a key; refused when it is not an issue's.
  partsOf(key: string): GitLabIssueKey {
    const match = assertFound(
      GITLAB_ISSUE_KEY.exec(key),
      () => new GitLabIssuesError(`${key} is not an issue of GitLab: write it group/project#12`),
    );
    return { project: match[1], iid: Number(match[2]) };
  }

  // The project of an issue's key.
  projectOf(key: string): string {
    return this.partsOf(key).project;
  }

  // The segment of the issue's branch: its project's name and its number, fix/shop-12.
  branchSegmentOf(key: string): string {
    const { project, iid } = this.partsOf(key);
    return `${this.projects.partsOf(project).name}-${iid}`;
  }
}
