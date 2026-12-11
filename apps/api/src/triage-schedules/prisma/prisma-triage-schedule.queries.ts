import type { Prisma } from '../../generated/prisma/client';
import { SHOWN_PROJECT } from '../../projects/prisma/prisma-project.queries';

// A schedule turned on whose next run has come, on an enabled project still in the folder and
// shown: the resolvers are not scheduled (the Builder starts them). Narrowed to an organization's
// projects by `within`, beside those terms, never instead of them.
export const dueScheduleWhere = (now: Date, within: Prisma.ProjectWhereInput = {}) =>
  ({
    enabled: true,
    project: { ...within, enabled: true, present: true, ...SHOWN_PROJECT },
    OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }],
  }) satisfies Prisma.TriageScheduleWhereInput;
