import { Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { Checkout } from '../checkout.port';
import { ProjectNotCheckedOut } from '../projects.errors';
import type {
  CheckoutProject,
  ScannedRepository,
} from '../../protocol/projects/projects.interface';
import type { WorkingArea } from '../projects.interface';
import type { CheckoutKind, CheckoutRequestOf } from '../../protocol/projects/projects.types';
import { RepositoriesFolder } from '../repositories-folder.port';
import { CheckoutLayoutUtils } from '../utils/checkout-layout.utils';
import { CloneFinderUtils } from '../utils/clone-finder.utils';
import { LocalSecretsUtils } from '../utils/local-secrets.utils';
import { RepositoryScannerUtils } from '../utils/repository-scanner.utils';

// The checkout of a member whose projects come from their folder (D48), with no database: a project
// is the clone of the repositories folder that has its git remote, found when the run starts; the
// area is laid out around it (CheckoutLayoutUtils). The local secrets of every clone a session reads
// are hidden. It reads the member's clones as they are, and holds nothing: a session's end releases
// nothing.
@Injectable()
export class FolderCheckout extends Checkout {
  constructor(
    private readonly folder: RepositoriesFolder,
    private readonly scanner: RepositoryScannerUtils,
    private readonly finder: CloneFinderUtils,
    private readonly layout: CheckoutLayoutUtils,
    private readonly secrets: LocalSecretsUtils,
  ) {
    super();
  }

  async resolve<K extends CheckoutKind>(request: CheckoutRequestOf<K>): Promise<WorkingArea> {
    const clones = await this.clonesHere();
    const { area, clones: read } = await this.layout.areaOf(request, (project) =>
      Promise.resolve(this.pathOf(project, clones)),
    );
    const secrets = await Promise.all(read.map((clone) => this.secrets.of(clone)));
    return { ...area, clones: read, localSecrets: secrets.flat(), notices: [] };
  }

  release(): void {}

  // The git repositories of the repositories folder now, each with its remote: none while no folder
  // is set, or when it cannot be read.
  private async clonesHere(): Promise<ScannedRepository[]> {
    const root = await this.folder.path();
    return root ? this.scanner.scan(root).catch(() => []) : [];
  }

  private pathOf(project: CheckoutProject, clones: readonly ScannedRepository[]): string {
    return assertFound(
      this.finder.find(project, clones),
      () => new ProjectNotCheckedOut(project.name),
    ).path;
  }
}
