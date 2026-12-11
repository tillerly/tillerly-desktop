import { Injectable } from '@nestjs/common';
import type { ProjectRecord } from '../../projects/projects.interface';
import { REPOSITORIES_NOTICE } from '../plans.constants';
import type { PlanRepositoriesChange, RepositoryNameMatch } from '../plans.interface';
import type { NoticeAuthor } from '../plans.types';

// A change of a plan's repositories while its conversation goes on: what it adds and takes out, what
// the dashboard tells the planner of it and who made it, and the repositories the planner names to add.
@Injectable()
export class PlanRepositoriesUtils {
  // The member's projects the change adds to the plan, not in it yet.
  addedOf({ plan, addProjectIds, projects }: PlanRepositoriesChange): ProjectRecord[] {
    const current = new Set(plan.projects.map((project) => project.id));
    return projects.filter(
      (project) => addProjectIds.includes(project.id) && !current.has(project.id),
    );
  }

  // The plan's repositories the change takes out.
  removedOf({ plan, removeProjectIds }: PlanRepositoriesChange): ProjectRecord[] {
    return plan.projects.filter((project) => removeProjectIds.includes(project.id));
  }

  // The plan's repositories once the change is made.
  after(change: PlanRepositoriesChange): string[] {
    const removed = new Set(this.removedOf(change).map((project) => project.id));
    return [
      ...change.plan.projects.map((project) => project.id).filter((id) => !removed.has(id)),
      ...this.addedOf(change).map((project) => project.id),
    ];
  }

  // What the dashboard tells the conversation: who added which repositories, and that the
  // planner reads them from its next turn; then who took which out; null for a change that leaves
  // them as they are.
  noticeOf(change: PlanRepositoriesChange, author: NoticeAuthor): string | null {
    const added = this.addedOf(change);
    const removed = this.removedOf(change);
    const sentences = [
      {
        projects: added,
        text: `${this.sentenceOf(REPOSITORIES_NOTICE.added, author, added)} ${this.readsOf(added)}`,
      },
      {
        projects: removed,
        text: this.sentenceOf(REPOSITORIES_NOTICE.removed, author, removed),
      },
    ]
      .filter(({ projects }) => projects.length > 0)
      .map(({ text }) => text);
    return sentences.length > 0 ? sentences.join(' ') : null;
  }

  // The names in a sentence: "api", "api and billing", "api, billing and ledger".
  namesOf(projects: readonly ProjectRecord[]): string {
    const names = projects.map(({ name }) => name);
    return [names.slice(0, -1).join(REPOSITORIES_NOTICE.comma), names.at(-1) ?? '']
      .filter((part) => part !== '')
      .join(REPOSITORIES_NOTICE.and);
  }

  private sentenceOf(
    words: string,
    author: NoticeAuthor,
    projects: readonly ProjectRecord[],
  ): string {
    return words.replace('{author}', author).replace('{names}', this.namesOf(projects));
  }

  // "it" for one repository added, "them" for several.
  private readsOf(projects: readonly ProjectRecord[]): string {
    return projects.length > 1 ? REPOSITORIES_NOTICE.readsMany : REPOSITORIES_NOTICE.readsOne;
  }

  // The projects each name the planner gives names: by their name, or by their slug on the code host
  // (`owner/repository`), which tells apart two of one name.
  matchesOf(projects: readonly ProjectRecord[], names: readonly string[]): RepositoryNameMatch[] {
    return names.map((name) => ({
      name,
      projects: projects.filter(
        (project) => project.name === name || project.codeHostRepo === name,
      ),
    }));
  }

  // The ids of the projects the planner names, once each name names one (PlanRulesUtils).
  namedIds(matches: readonly RepositoryNameMatch[]): string[] {
    return [...new Set(matches.flatMap(({ projects }) => projects.map(({ id }) => id)))];
  }
}
