import { Injectable } from '@nestjs/common';
import type {
  PermissionAnswer,
  PermissionAnswered,
} from '@tillerly/runner/protocol/policies/policies.types';
import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { OptionalUtils } from '../common/utils/optional.utils';
import type { NewDomainEvent } from '../domain-events/domain-events.interface';
import type { Prisma } from '../generated/prisma/client';
import type { RunnerStreamEvent } from '../runners/runners.interface';
import { SlotNameUtils } from '../runs/utils/slot-name.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { SessionTicketUtils } from '../work/tickets/utils/session-ticket.utils';
import { ANSWER_STATUSES } from './permission-requests.constants';
import type { RunningRunOwnerRow, PermissionRequestView } from './permission-requests.types';
import type {
  NewPermissionRequest,
  PermissionRequestRecord,
} from './permission-requests.interface';
import type {
  AnsweredPermissionRow,
  PermissionRequestRow,
} from './prisma/prisma-permission-request.types';

// A Permission request with the session that asked it: its agent, slot, harness, status, the tickets it
// worked on as they are now, and the one it followed up or was started for (SessionTicketUtils reads both).
export const permissionRequestSelect = {
  id: true,
  runId: true,
  memberId: true,
  kind: true,
  target: true,
  detail: true,
  status: true,
  answer: true,
  askedAt: true,
  answeredAt: true,
  run: {
    select: {
      slot: true,
      harnessKey: true,
      status: true,
      actor: { select: { type: true } },
      tickets: { select: { ticket: { select: { key: true, status: true, updatedAt: true } } } },
      followUpTicket: { select: { key: true } },
      planTicket: { select: { ticketKey: true } },
    },
  },
} satisfies Prisma.PermissionRequestSelect;

// An answer as it is sent again to the Runner: the request, its run and the answer.
export const answeredPermissionSelect = {
  id: true,
  runId: true,
  answer: true,
} satisfies Prisma.PermissionRequestSelect;

@Injectable()
export class PermissionRequestMapper {
  constructor(
    private readonly slots: SlotNameUtils,
    private readonly optional: OptionalUtils,
    private readonly sessionTickets: SessionTicketUtils,
  ) {}

  toRecord(row: PermissionRequestRow): PermissionRequestRecord {
    return {
      id: row.id,
      runId: row.runId,
      memberId: row.memberId,
      kind: row.kind,
      target: row.target,
      detail: row.detail,
      status: row.status,
      answer: row.answer,
      askedAt: row.askedAt.toISOString(),
      answeredAt: row.answeredAt?.toISOString() ?? null,
      run: {
        actorType: row.run.actor.type,
        slot: row.run.slot,
        harnessKey: row.run.harnessKey,
        status: row.run.status,
        ticketKeys: row.run.tickets.map((link) => link.ticket.key).sort(),
        ticketKey: this.sessionTickets.keyOf({
          worked: row.run.tickets.map((link) => link.ticket),
          startedFor: row.run.followUpTicket?.key ?? row.run.planTicket?.ticketKey ?? null,
        }),
      },
    };
  }

  // The dashboard's view of it, with whether Always is offered (PermissionRequestsService).
  toView(record: PermissionRequestRecord, alwaysOffered: boolean): PermissionRequestView {
    return {
      id: record.id,
      runId: record.runId,
      actorType: record.run.actorType,
      slot: record.run.slot,
      slotName: this.slots.nameOf({ actorType: record.run.actorType, slot: record.run.slot }),
      ticketKeys: record.run.ticketKeys,
      kind: record.kind,
      target: record.target,
      detail: record.detail,
      status: record.status,
      answer: record.answer,
      askedAt: record.askedAt,
      answeredAt: record.answeredAt,
      alwaysOffered,
    };
  }

  // The organization and member a request is stored with: its run's.
  toRunOwner(row: RunningRunOwnerRow): OwnerRef {
    return { tenantId: row.tenant_id, memberId: row.member_id };
  }

  // The row of a request the Runner posted, with its run's organization and member.
  toData(input: NewPermissionRequest, run: OwnerRef): Prisma.PermissionRequestUncheckedCreateInput {
    return {
      id: input.asked.id,
      tenantId: run.tenantId,
      memberId: run.memberId,
      runId: input.runId,
      kind: input.asked.kind,
      target: input.asked.target,
      detail: input.asked.detail,
    };
  }

  // The request announced to its member (D158, D161): their Runner app tells them, on the ticket its
  // session is on.
  toAsked(record: PermissionRequestRecord, run: OwnerRef): NewDomainEvent {
    return {
      subjectKey: record.run.ticketKey,
      tenantId: run.tenantId,
      event: {
        name: 'PermissionRequestAsked',
        payload: { permissionRequestId: record.id, memberId: run.memberId },
      },
    };
  }

  // The write of an answer: the status it leaves, the answer and when.
  toAnswerData(
    answer: PermissionAnswer,
    at: Date,
  ): Prisma.PermissionRequestUpdateManyMutationInput {
    return { status: ANSWER_STATUSES[answer], answer, answeredAt: at };
  }

  // An answered request as the Runner's stream carries it (RUNNER_EVENTS.permissionAnswered): its
  // answer is there, as its where read only answered ones (permission_requests_answer_check).
  toAnswered(row: AnsweredPermissionRow): PermissionAnswered[] {
    return this.optional
      .listOf(row.answer)
      .map((answer) => ({ runId: row.runId, requestId: row.id, answer }));
  }

  toAnsweredEvent(answered: PermissionAnswered): RunnerStreamEvent {
    return {
      type: RUNNER_EVENTS.permissionAnswered,
      data: { runId: answered.runId, requestId: answered.requestId, answer: answered.answer },
    };
  }
}
