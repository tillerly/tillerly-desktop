import { Injectable } from '@nestjs/common';
import { HarnessesService } from '../../harnesses/harnesses.service';
import { ProjectsService } from '../../projects/projects.service';
import { RunnerOwnersService } from '../../runners/runner-owners.service';
import type { PairedRunnerRef } from '../../runners/runners.interface';
import { SettingsService } from '../../settings/settings.service';
import type { RunnerConfiguration } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// GET /api/runner/configuration: what the Runner reads instead of a configuration of its own (D56),
// the person's (D179): their repositories folder, the folders of the projects of every tenant of
// theirs — a membership no longer theirs is not read —, and the path of each harness's CLI
// with the login it is checked with.
@Injectable()
export class RunnerConfigurationService {
  constructor(
    private readonly settings: SettingsService,
    private readonly projects: ProjectsService,
    private readonly harnesses: HarnessesService,
    private readonly owners: RunnerOwnersService,
  ) {}

  async of({ userId }: PairedRunnerRef): Promise<RunnerConfiguration> {
    const owners = await this.owners.ownersOf(userId);
    const [repositoriesFolder, harnesses] = await Promise.all([
      this.settings.reposRootOf(userId),
      this.harnesses.configuredBinaries(userId, owners),
    ]);
    let projectPaths: string[] = [];
    for (const owner of owners) {
      projectPaths = projectPaths.concat(await this.projects.placedPathsOf(owner));
    }
    return { repositoriesFolder, projectPaths, harnesses };
  }
}
