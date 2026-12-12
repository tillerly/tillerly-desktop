import type {
  BuilderTicketStatus,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import { CANCELLABLE_STATUSES } from '@tillerly/contracts/builder/builder.constants';
import { builderTicketStatusSchema } from '@tillerly/contracts/builder/builder.validators';
import type { BuilderKey } from './labels';

// The Builder's list of tickets: the status the URL asks for, the active ones by default, what each
// status says when empty, the links that keep it, and whether a ticket may be cancelled or
// reassigned, with which plan.
//
// The list shows the tickets in progress unless the URL asks for the done or the declined ones.
export const STATUS_PARAM = 'status';
export const DEFAULT_STATUS: BuilderTicketStatus = 'active';
export const LIST_STATUSES = builderTicketStatusSchema.options;

export const statusOf = (param: string | null): BuilderTicketStatus => {
  const parsed = builderTicketStatusSchema.safeParse(param);
  return parsed.success ? parsed.data : DEFAULT_STATUS;
};

// A ticket is cancelled until it is merged — the API's own list, so the two never disagree — and by
// its owner only (D64).
export const isCancellable = (
  { status }: Pick<BuilderTicketView, 'status'>,
  mine: boolean,
): boolean => mine && CANCELLABLE_STATUSES.includes(status);

// The plan a ticket is reassigned with: its own when it was started, the plan of Plans it is
// a ticket of when it was planned; none when the viewer may not reassign it, or it has no plan.
export const reassignedPlanOf = ({
  reassignable,
  planId,
  planTicket,
}: Pick<BuilderTicketView, 'reassignable' | 'planId' | 'planTicket'>): string | null =>
  reassignable ? (planId ?? planTicket?.planId ?? null) : null;

// What each status of the list holds when it holds nothing, and how it fills.
export const LIST_EMPTY: Record<BuilderTicketStatus, BuilderKey> = {
  active: 'list.empty.active',
  done: 'list.empty.done',
  declined: 'list.empty.declined',
};

// The list shown, the other parameters of the URL (the filters of the table) kept.
export const withStatus = (
  params: URLSearchParams,
  status: BuilderTicketStatus,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.set(STATUS_PARAM, status);
  return next;
};

// What a link of the list keeps of the URL: the status it shows, so that opening a ticket does not
// change the list; the Step chosen on the page left is that page's.
export const listSearchOf = (params: URLSearchParams): string => {
  const status = params.get(STATUS_PARAM);
  return status === null ? '' : `?${new URLSearchParams([[STATUS_PARAM, status]]).toString()}`;
};
