import type { Prisma } from '../../generated/prisma/client';
import type {
  planAdrSelect,
  planBuilderTicketSelect,
  planDomainTermSelect,
  plannedTicketSelect,
  planOfTenantSelect,
  planMessageSelect,
  planQuestionSelect,
  planSelect,
  planSummarySelect,
  planTicketSelect,
} from '../plan.mapper';

export type PlanRow = Prisma.PlanGetPayload<{ select: typeof planSelect }>;

export type PlanSummaryRow = Prisma.PlanGetPayload<{ select: typeof planSummarySelect }>;

export type PlanTicketRow = Prisma.PlanTicketGetPayload<{ select: typeof planTicketSelect }>;

export type PlanAdrRow = Prisma.PlanAdrGetPayload<{ select: typeof planAdrSelect }>;

export type PlanDomainTermRow = Prisma.PlanDomainTermGetPayload<{
  select: typeof planDomainTermSelect;
}>;

export type PlanMessageRow = Prisma.PlanMessageGetPayload<{ select: typeof planMessageSelect }>;

export type PlanOfTenantRow = Prisma.PlanGetPayload<{ select: typeof planOfTenantSelect }>;

export type PlannedTicketRow = Prisma.PlanTicketGetPayload<{ select: typeof plannedTicketSelect }>;

export type PlanQuestionRow = Prisma.PlanQuestionGetPayload<{ select: typeof planQuestionSelect }>;

// A plan's open questions, as the list's GROUP BY counts them.
export type OpenQuestionCountRow = Pick<Prisma.PlanQuestionGroupByOutputType, 'planId'> & {
  _count: { _all: number };
};

// An organization the implementation loop's GROUP BY found a requested plan in.
export type PlanTenantRow = Pick<Prisma.PlanGroupByOutputType, 'tenantId'>;

export type PlanBuilderTicketRow = Prisma.BuilderTicketGetPayload<{
  select: typeof planBuilderTicketSelect;
}>;
