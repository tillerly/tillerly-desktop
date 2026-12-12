// The words of the interface's package (D178): what its own components say, whichever application
// renders them — the design system's and the page frame's, owned by no feature. English is the first
// language; an application adds this bundle to its own under UI_NAMESPACE (resources.ts).
export const ui = {
  loading: 'Loading…',
  cancel: 'Cancel',
  continue: 'Continue',
  loadMore: 'Load more',
  none: '—',
  // A poll failed while the page still shows what it read before: the API restarting under
  // npm run dev is normal, so this is one quiet line, not an alarm.
  stale: 'Could not refresh: what is shown may not be current.',
  time: {
    inAMoment: 'in a moment',
    justNow: 'just now',
  },
  clipboard: {
    // A page served over plain http, from another machine: the browser gives it no clipboard.
    unavailable: 'This browser does not let the page copy here: select the text and copy it.',
  },
  // The button of a password field (PasswordInput): what it will do.
  password: {
    show: 'Show the password',
    hide: 'Hide the password',
  },
  // The product, and what its pages outside the frame say of it beside their form (design/dashboard
  // 07-sign-in): the claim in two lines, the first one quieter, and where the agents run.
  brand: {
    product: 'Tillerly',
    claimFirst: 'Hand off the work.',
    claimSecond: 'Keep the decisions.',
    where: 'Agents run in your OS sandbox, on your machine.',
  },
} as const;
