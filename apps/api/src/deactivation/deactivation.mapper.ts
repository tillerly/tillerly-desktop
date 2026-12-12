import { Injectable } from '@nestjs/common';
import type { MemberRecord } from '../members/members.types';
import { SlotNameUtils } from '../runs/utils/slot-name.utils';
import type { LiveWorkRecords } from './deactivation.interface';
import type { DeactivationView, LivePlanView, LiveWorkView } from './deactivation.types';

// A member's deactivation as its dialog reads it (D74): the member, their live work — their Builder
// tickets, the plans of the planned tickets among them, their sessions by their slot's name, their
// open tickets and human actions counted — and whether that work blocks the deactivation.
@Injectable()
export class DeactivationMapper {
  constructor(private readonly slots: SlotNameUtils) {}

  toView(member: MemberRecord, liveWork: LiveWorkView, blocked: boolean): DeactivationView {
    return { member: { id: member.id, name: member.name }, liveWork, blocked };
  }

  // The plans are those of the planned tickets among them, once each.
  toLiveWork({
    builderTickets,
    sessions,
    openTickets,
    openHumanActions,
  }: LiveWorkRecords): LiveWorkView {
    const plans = new Map<string, LivePlanView>(
      builderTickets.flatMap(({ planTicket }) =>
        planTicket
          ? [[planTicket.planId, { id: planTicket.planId, title: planTicket.planTitle }]]
          : [],
      ),
    );
    return {
      builderTickets: builderTickets.map(({ id, key, summary }) => ({ id, key, summary })),
      plans: [...plans.values()],
      sessions: sessions.map(({ id, actorType, slot, ticketKey }) => ({
        id,
        name: this.slots.nameOf({ actorType, slot }),
        ticketKey,
      })),
      openTickets,
      openHumanActions,
    };
  }
}
