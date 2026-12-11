import { Injectable } from '@nestjs/common';
import { assertFound } from '../../../../common/assert';
import { GITLAB_PROJECT_PATH } from '../gitlab-issues.constants';
import { GitLabIssuesError } from '../gitlab-issues.errors';
import type { GitLabProjectPath } from '../gitlab-issues.interface';

// A project's path on GitLab, read once: its group — a group, its subgroups — and its own name.
// Whatever needs a part of it asks here, so that no caller cuts a path by hand.
@Injectable()
export class GitLabProjectPathUtils {
  isPath(path: string): boolean {
    return GITLAB_PROJECT_PATH.test(path);
  }

  // The parts of a path; refused when it is not group/…/project.
  partsOf(path: string): GitLabProjectPath {
    const match = assertFound(
      GITLAB_PROJECT_PATH.exec(path),
      () =>
        new GitLabIssuesError(
          `${path} is not a project of GitLab: write its Issues project group/project`,
        ),
    );
    return { path, group: match[1], name: match[2] };
  }
}
