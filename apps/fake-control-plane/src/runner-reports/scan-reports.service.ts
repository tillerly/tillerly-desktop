import type { ProjectView, ScanView } from '@tillerly/contracts/projects/projects.types';
import type { FolderScan } from '@tillerly/runner/protocol/projects/projects.types';
import type { ProjectsBuilders } from '../projects/projects.builders';
import type { ProjectsState } from '../projects/projects.interface';
import type { CaseTable } from '../common/utils/cases.types';
import type { CasesUtils } from '../common/utils/cases.utils';
import type { AcmeWorld } from '../world/acme-world';

// What a listing of the person's folder comes to (POST /api/runner/scan): the repositories
// found that were no project yet added — each by its folder —, the listing's figures, or why it could
// not list it.
export class ScanReportsService {
  private readonly outcomes: CaseTable<FolderScan, 'outcome', ProjectsState, ScanView> = {
    listed: (scan, state) => {
      const known = (path: string): boolean =>
        state.projects.some((project) => project.path === path);
      const added = scan.repositories
        .filter((repository) => !known(repository.path))
        .map((repository) =>
          this.projects.added({
            id: this.world.nextId('project'),
            name: repository.name,
            repository: null,
            path: repository.path,
            remoteUrl: repository.remoteUrl,
            baseBranch: repository.baseBranch,
          }),
        );
      state.projects = state.projects.concat(added);
      return this.answered(
        {
          root: scan.root,
          found: scan.repositories.length,
          added: added.length,
          missing: this.missing(state.projects, scan.inFolder),
          skipped: scan.repositories.filter((repository) => repository.remoteUrl === null).length,
        },
        null,
      );
    },
    failed: (scan) => this.answered(null, scan.message),
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly projects: ProjectsBuilders,
    private readonly cases: CasesUtils,
  ) {}

  // The scan recorded on the tenant's projects, and the listing's view.
  reported(state: ProjectsState, scan: FolderScan): ScanView {
    return this.cases.handle(this.outcomes, 'outcome', scan, state);
  }

  // The projects of a folder whose clone the listing did not find.
  private missing(projects: readonly ProjectView[], inFolder: readonly string[]): number {
    return projects.filter((project) => project.path !== null && !inFolder.includes(project.path))
      .length;
  }

  private answered(result: ScanView['result'], failure: string | null): ScanView {
    return { result, failure, answer: 'none', answeredAt: this.world.now() };
  }
}
