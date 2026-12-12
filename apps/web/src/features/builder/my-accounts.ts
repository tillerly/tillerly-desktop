import type {
  ProjectTicketView,
  SiteAccount,
  TicketSite,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// Whose a ticket is: the account of the viewer's credential on the site the ticket was read on
// (ProjectTicketsView.accounts). Each tracker has its ids, so an account of one site is never matched
// against a ticket of another: the tickets of GitHub and of Jira are each the viewer's on their own.

// Whose a ticket is: the viewer's account on the site the ticket was read on, never matched against
// another site's, and whether the ticket is assigned to it.
//
// The viewer's account id on a site; null while that site has not said whose its credential is.
export const accountIdOn = (accounts: readonly SiteAccount[], site: TicketSite): string | null =>
  accounts.find(
    (candidate) => candidate.tracker === site.tracker && candidate.siteUrl === site.siteUrl,
  )?.account?.id ?? null;

// Whether the ticket is assigned to the viewer's account on the site it was read on: never while
// that site has not said whose its credential is. Their own work in progress can start.
export const isAssignedTo = (
  { assigneeId, site }: Pick<ProjectTicketView, 'assigneeId' | 'site'>,
  accounts: readonly SiteAccount[],
): boolean => {
  const myId = accountIdOn(accounts, site);
  return myId !== null && assigneeId === myId;
};
