import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  PermissionRequestStatus,
  PermissionRequestView,
} from '@tillerly/contracts/permission-requests/permission-requests.types';
import type {
  PermissionAnswer,
  PermissionKind,
} from '@tillerly/runner/protocol/policies/policies.types';

// What a request asks, and of which session.
interface Asked {
  id: string;
  kind: PermissionKind;
  target: string;
  detail?: string | null;
  actorType?: ActorType;
  slotName?: string;
  ticketKeys?: string[];
  runId?: string;
  askedAt?: string;
  alwaysOffered?: boolean;
}

// Where it is: pending, or answered, or closed.
interface Where {
  status: PermissionRequestStatus;
  answer: PermissionAnswer | null;
}

const PENDING: Where = { status: 'pending', answer: null };

// A Permission request as the API answers it (PermissionRequestView): a resolver's, pending, Always
// offered, unless told otherwise.
export const permissionRequestView = (
  asked: Asked,
  where: Where = PENDING,
): PermissionRequestView => ({
  id: asked.id,
  runId: asked.runId ?? 'run-1',
  actorType: asked.actorType ?? 'resolver',
  slot: 2,
  slotName: asked.slotName ?? 'Resolver 2',
  ticketKeys: asked.ticketKeys ?? ['ACME-412'],
  kind: asked.kind,
  target: asked.target,
  detail: asked.detail ?? null,
  status: where.status,
  answer: where.answer,
  askedAt: asked.askedAt ?? new Date(Date.now() - 3 * 60_000).toISOString(),
  answeredAt: where.answer === null ? null : new Date().toISOString(),
  alwaysOffered: asked.alwaysOffered ?? true,
});
