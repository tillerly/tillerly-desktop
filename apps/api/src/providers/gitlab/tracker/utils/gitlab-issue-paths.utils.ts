import { Injectable } from '@nestjs/common';
import { GITLAB_ISSUE_PAGE } from '../gitlab-issues.constants';
import type { TrackerSource } from '../../../../connectors/trackers/trackers.interface';
import type { GitLabIssueSource } from '../gitlab-issues.interface';
import { GitLabApiUtils } from '../../utils/gitlab-api.utils';
import { GitLabProjectPathUtils } from './gitlab-project-path.utils';

// The paths of GitLab's REST API the tracker reads: a project's issues, with its label, the
// most recently updated first; an issue; its notes. Only a project's path reaches them, refused when it
// is not group/…/project, and every part is encoded.
@Injectable()
export class GitLabIssuePathsUtils {
  constructor(
    private readonly api: GitLabApiUtils,
    private readonly projects: GitLabProjectPathUtils,
  ) {}

  // What one source is read with: its Issues project, refused when it is no path of GitLab's, its
  // label, and whether the closed issues count.
  sourceOf({ projectKey, label }: TrackerSource, includeDone: boolean): GitLabIssueSource {
    return { project: this.projects.partsOf(projectKey).path, label, includeDone };
  }

  // One page of a project's issues: the open ones, or every one when the done ones count.
  issuesOf({ project, label, includeDone }: GitLabIssueSource, page: number): string {
    return [
      `${this.projectPathOf(project)}/issues?order_by=updated_at&sort=desc`,
      includeDone ? '' : '&state=opened',
      label === null ? '' : `&labels=${encodeURIComponent(label)}`,
      `&per_page=${GITLAB_ISSUE_PAGE}&page=${page}`,
    ].join('');
  }

  issueOf(project: string, iid: number): string {
    return `${this.projectPathOf(project)}/issues/${iid}`;
  }

  // The newest notes of an issue, newest first.
  notesOf(project: string, iid: number, count: number): string {
    return `${this.issueOf(project, iid)}/notes?sort=desc&order_by=created_at&per_page=${count}`;
  }

  private projectPathOf(project: string): string {
    return `projects/${this.api.projectIdOf(this.projects.partsOf(project).path)}`;
  }
}
