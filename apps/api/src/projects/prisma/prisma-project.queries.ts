import type { Prisma } from '../../generated/prisma/client';

// A project whose repository is on no code host is not shown: its pull requests could not be
// followed, and no agent works on it — it is never a run's, nor due for a triage (the triage
// schedules read it too).
export const SHOWN_PROJECT = { codeHostRepo: { not: null } } satisfies Prisma.ProjectWhereInput;
