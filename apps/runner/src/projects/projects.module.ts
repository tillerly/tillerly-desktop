import { Module } from '@nestjs/common';
import { CheckoutPlaceholdersUtils } from './utils/checkout-placeholders.utils';
import { CloneRemotesUtils } from './utils/clone-remotes.utils';
import { GitRemoteUtils } from './utils/git-remote.utils';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { ApiRepositoriesFolder } from './api-repositories-folder.adapter';
import { Checkout } from './checkout.port';
import { CloneCheckout } from './clone-checkout/clone-checkout.adapter';
import { CloneTurnsService } from './clone-turns.service';
import { FolderCheckout } from './folder-checkout/folder-checkout.adapter';
import { RepositoriesFolder } from './repositories-folder.port';
import { RunnerScanService } from './runner-scan.service';
import { SourceCheckout } from './source-checkout/source-checkout.adapter';
import { CheckoutLayoutUtils } from './utils/checkout-layout.utils';
import { CloneFinderUtils } from './utils/clone-finder.utils';
import { GitUtils } from './utils/git.utils';
import { LocalSecretsUtils } from './utils/local-secrets.utils';
import { ManagedCloneUtils } from './utils/managed-clone.utils';
import { RealPathUtils } from './utils/real-path.utils';
import { RepositoryScannerUtils } from './utils/repository-scanner.utils';
import { ServedClonesUtils } from './utils/served-clones.utils';
import { TicketRepositoryUtils } from './utils/ticket-repository.utils';
import { WorktreeFoldersUtils } from './utils/worktree-folders.utils';

// The member's projects on this Runner's machine: where a job works, by where their projects come from
// — the clones of their repositories folder, found by their git remote, or the Runner's own clones of
// the code host's (D83) —, the listing of that folder when the dashboard asks, and the git
// of the clones and of the tickets' repositories beside them, which the tools and the worktrees use.
@Module({
  imports: [ControlPlaneModule],
  providers: [
    { provide: Checkout, useClass: SourceCheckout },
    FolderCheckout,
    CloneCheckout,
    { provide: RepositoriesFolder, useClass: ApiRepositoriesFolder },
    RunnerScanService,
    CloneTurnsService,
    CheckoutLayoutUtils,
    CheckoutPlaceholdersUtils,
    CloneFinderUtils,
    CloneRemotesUtils,
    GitRemoteUtils,
    GitUtils,
    LocalSecretsUtils,
    ManagedCloneUtils,
    RealPathUtils,
    RepositoryScannerUtils,
    ServedClonesUtils,
    TicketRepositoryUtils,
    WorktreeFoldersUtils,
  ],
  exports: [
    Checkout,
    RepositoriesFolder,
    RunnerScanService,
    CloneTurnsService,
    CloneRemotesUtils,
    GitUtils,
    ManagedCloneUtils,
    RealPathUtils,
    RepositoryScannerUtils,
    ServedClonesUtils,
    TicketRepositoryUtils,
    WorktreeFoldersUtils,
  ],
})
export class ProjectsModule {}
