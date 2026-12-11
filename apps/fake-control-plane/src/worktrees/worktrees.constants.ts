import { ACME_IDS, ACME_REPOSITORIES, ACME_TICKETS } from '../world/world.constants';
import { EXAMPLE_REPOS_ROOT } from '../projects/projects.constants';
import type { ExampleWorktree } from './worktrees.interface';

// The refusal of a worktree the Runner did not list (WorktreeNotListed of the API).
export const WORKTREE_NOT_LISTED = 'WORKTREE_NOT_LISTED';

// Where the example person's Runner keeps its worktrees.
export const EXAMPLE_WORKTREES_ROOT = `${EXAMPLE_REPOS_ROOT}/.tillerly-worktrees`;

// The worktrees the example person's Runner listed last: the running resolver's ticket in
// the storefront, kept by its session; a ledger ticket's, with a change not committed.
export const ACME_WORKTREES: readonly ExampleWorktree[] = [
  {
    id: 'a1b2c3d4e5f60718',
    ticket: ACME_TICKETS.checkout,
    builderTicketId: ACME_IDS.builderCheckout,
    repository: ACME_REPOSITORIES.storefront,
    projectId: ACME_IDS.storefront,
    projectName: 'storefront',
    branch: 'feature/ACME-101-checkout-retry',
    hoursAgo: 1,
    uncommitted: false,
    notPushed: 0,
    inUse: true,
  },
  {
    id: '0f1e2d3c4b5a6978',
    ticket: ACME_TICKETS.ledger,
    builderTicketId: ACME_IDS.builderLedger,
    repository: ACME_REPOSITORIES.ledger,
    projectId: ACME_IDS.ledger,
    projectName: 'ledger',
    branch: 'feature/ACME-102-ledger-export',
    hoursAgo: 26,
    uncommitted: true,
    notPushed: 2,
    inUse: false,
  },
];

// When the example's Runner last listed them.
export const LISTED_HOURS_AGO = 1;
