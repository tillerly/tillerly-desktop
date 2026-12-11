import { Injectable } from '@nestjs/common';
import type {
  NotificationKind,
  NotificationMutes,
} from '@tillerly/runner/protocol/notifications/notifications.types';
import type { WaitingFacts } from '../notifications.interface';

// The member's mutes, read (D161): whether a kind is told to them, and how many things the summary of
// a stream opened counts — their open human actions unless they muted those, and their Permission
// requests always, a kind no member mutes.
@Injectable()
export class NotificationMutesUtils {
  shown({ muted }: NotificationMutes, kind: NotificationKind): boolean {
    return !muted.some((mutedKind) => mutedKind === kind);
  }

  waitingOf({ mutes, openActions, pendingRequests }: WaitingFacts): number {
    return pendingRequests + openActions * Number(this.shown(mutes, 'human_action'));
  }
}
