// The words of the tickets feature, in the first language: the status of a ticket a resolver holds,
// with one tone everywhere (CONTEXT.md, Dashboard) — on Work, on a plan, on the Builder.
export const tickets = {
  status: {
    in_progress: 'In progress',
    pushed: 'Pushed · open the PR',
    pr_open: 'PR open',
    needs_human: 'Needs you',
    merged: 'Merged',
    declined: 'Declined',
    // Cancelled in the Builder: its sessions stopped, its branch and pull request left as they were.
    cancelled: 'Cancelled',
  },
} as const;
