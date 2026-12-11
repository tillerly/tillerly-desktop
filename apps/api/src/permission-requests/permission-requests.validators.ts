import { z } from 'zod';
import {
  permissionAnswerSchema,
  permissionKindSchema,
} from '@tillerly/runner/protocol/policies/policies.validators';
import { idParamSchema } from '../common/common.validators';
import { actorTypeSchema } from '../actors/actors.validators';

// Where a Permission request is: waiting for its member, allowed (once, for the session or
// always), denied, or closed with its run, unanswered.
export const permissionRequestStatusSchema = z.enum(['pending', 'allowed', 'denied', 'closed']);

// GET /api/permission-requests: the member's requests, oldest first, of one status — ?status=pending,
// what the dashboard's dialog and the sidebar's count poll (PO-b2) —, of one run — ?runId=, its page,
// answered or not —, or both; one of them at least, so that no read lists every request.
export const permissionRequestsQuerySchema = z
  .object({
    status: permissionRequestStatusSchema.optional(),
    runId: idParamSchema.optional(),
  })
  .refine((query) => query.status !== undefined || query.runId !== undefined, {
    message: 'Name a status or a run',
  });

// POST /api/permission-requests/:id/answer: once, for the session, always — a rule of the
// member's Policy for the run's agent —, or deny.
export const answerPermissionRequestBodySchema = z.object({ answer: permissionAnswerSchema });

export const permissionRequestIdParamSchema = idParamSchema;

// The run a Runner's post is about (POST /api/runner/runs/:id/permission-requests).
export const permissionRunIdParamSchema = idParamSchema;

// The organization and member of a run still running, read with a lock its end waits for (FOR SHARE,
// PrismaPermissionRequestRepository.add): $queryRaw's rows have no type until this gives them one.
export const runningRunOwnerRowsSchema = z.array(
  z.object({ tenant_id: z.string(), member_id: z.string() }),
);

// A Permission request as the dashboard reads it (D154, PO-b2): what it asks — whole —, the session
// that asks — its agent, its slot, its tickets: "Resolver · ACME-412 · slot 2 · waiting 3 min" —,
// where it is, and whether Always can be answered.
export const permissionRequestViewSchema = z.object({
  id: z.string(),
  runId: z.string(),
  actorType: actorTypeSchema,
  slot: z.number(),
  // "Resolver 2" for a resolver, the agent's name for the others (SlotNameUtils).
  slotName: z.string(),
  ticketKeys: z.array(z.string()),
  kind: permissionKindSchema,
  // The command, the harness's name of the tool, the destination as host:port.
  target: z.string(),
  // A tool's arguments, as the harness gave them, cut.
  detail: z.string().nullable(),
  status: permissionRequestStatusSchema,
  answer: permissionAnswerSchema.nullable(),
  askedAt: z.string(),
  answeredAt: z.string().nullable(),
  // Whether Always is answered: the target names a rule of the member's Policy — a command as a rule
  // writes it, a destination, a tool of one of their connectors — no fixed limit refuses.
  alwaysOffered: z.boolean(),
});

// The list GET /api/permission-requests answers.
export const permissionRequestViewsSchema = z.array(permissionRequestViewSchema);
