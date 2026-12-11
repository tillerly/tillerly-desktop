import { Injectable } from '@nestjs/common';
import { GITLAB_EPIC_KEY_SEPARATOR, GITLAB_EPIC_URL } from '../gitlab-issues.constants';
import type { GitLabEpicRef } from '../gitlab-issues.interface';
import type { GitLabEpicWorkItem } from '../gitlab-issues.types';
import { GitLabProjectPathUtils } from './gitlab-project-path.utils';

// A group's epic: its key is GitLab's reference to it from elsewhere, `<group path>&<iid>`,
// built the same from an issue's epic, which the REST API links by its page, and from a work item of
// type Epic, which the GraphQL API answers with its group — so a ticket's epic and a plan's are one key.
@Injectable()
export class GitLabEpicsUtils {
  constructor(private readonly projects: GitLabProjectPathUtils) {}

  keyOf({ group, iid }: GitLabEpicRef): string {
    return `${group}${GITLAB_EPIC_KEY_SEPARATOR}${iid}`;
  }

  // The key of an issue's epic, from its page `/groups/<path>/-/epics/<iid>`; null when it is not one.
  keyOfUrl(url: string): string | null {
    const match = GITLAB_EPIC_URL.exec(url);
    return match ? this.keyOf({ group: match[1], iid: match[2] }) : null;
  }

  // The words epics are searched by, trimmed; none typed is no search.
  searchOf(text: string): string | null {
    const words = text.trim();
    return words === '' ? null : words;
  }

  // The groups of projects, each once: a plan's epics are those of its projects' groups, and of
  // their ancestors. A key that is no path of GitLab's — another tracker's — names no group.
  groupsOf(projects: readonly string[]): string[] {
    const groups = projects
      .filter((project) => this.projects.isPath(project))
      .map((project) => this.projects.partsOf(project).group);
    return Array.from(new Set(groups));
  }

  // The epics several groups answered, the most recently updated first, each once: a group and the
  // one above it both answer the epics of the one above.
  newestOnce(epics: readonly GitLabEpicWorkItem[]): GitLabEpicWorkItem[] {
    const newestFirst = epics.toSorted(
      (one, other) => Date.parse(other.updatedAt) - Date.parse(one.updatedAt),
    );
    const keys = newestFirst.map((epic) => this.keyOfItem(epic));
    return newestFirst.filter((_epic, index) => keys.indexOf(keys[index]) === index);
  }

  keyOfItem(epic: GitLabEpicWorkItem): string {
    return this.keyOf({ group: epic.namespace.fullPath, iid: epic.iid });
  }
}
