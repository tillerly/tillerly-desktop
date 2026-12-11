import { Injectable } from '@nestjs/common';
import type {
  ClonedRepository,
  LocatedRepository,
  PlacedProject,
  ProjectRecord,
  ScanCounts,
} from '../projects.interface';
import type { ScanResult } from '../projects.types';

// What a scan of a member's folder keeps, and what it answers. A member has one project per code
// host repository (D48): of several clones of one, the scan keeps the one the project is at already,
// else the first by its path; a repository on no code host is not kept.
@Injectable()
export class ScanPlanUtils {
  clonesToSave(
    repositories: readonly LocatedRepository[],
    existing: readonly ProjectRecord[],
  ): ClonedRepository[] {
    const kept = new Set(existing.map((project) => this.keyOf(project)));
    const onCodeHost = repositories.flatMap(({ codeHost, codeHostRepo, ...repository }) =>
      codeHost === null || codeHostRepo === null ? [] : [{ ...repository, codeHost, codeHostRepo }],
    );
    const ordered = onCodeHost.sort(
      (a, b) =>
        Number(!kept.has(this.keyOf(a))) - Number(!kept.has(this.keyOf(b))) ||
        a.path.localeCompare(b.path),
    );
    return ordered.filter(
      (clone, index) =>
        ordered.findIndex((other) => this.repositoryOf(other) === this.repositoryOf(clone)) ===
        index,
    );
  }

  // The projects with a clone in a folder: the ones a scan may find missing. One with no path is not
  // present already, and no scan looks at it.
  placed(projects: readonly ProjectRecord[]): PlacedProject[] {
    return projects.flatMap(({ path, ...project }) =>
      path === null ? [] : [{ ...project, path }],
    );
  }

  // Skipped: found and not saved — on no code host, another clone, or a folder whose path another
  // project of the member holds.
  resultOf({ root, found, saved, before, after, missing }: ScanCounts): ScanResult {
    return { root, found, added: after - before, missing, skipped: found - saved };
  }

  private keyOf({
    codeHost,
    codeHostRepo,
    path,
  }: Pick<ProjectRecord, 'codeHost' | 'codeHostRepo' | 'path'>): string {
    return JSON.stringify([codeHost, codeHostRepo, path]);
  }

  // One repository on one code host: owner/repo on two code hosts is two.
  private repositoryOf({ codeHost, codeHostRepo }: ClonedRepository): string {
    return JSON.stringify([codeHost, codeHostRepo]);
  }
}
