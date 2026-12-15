import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RunnerNotPairedHere } from '../../control-plane/control-plane.errors';
import type { MutableNotificationKind } from '@tillerly/contracts/notifications/notifications.types';
import type { MutesProblem, NotificationMute } from '../runner-app.types';

// The member's mutes in the app (D161): the list a change of one box makes, and why a read failed —
// the machine not paired yet, or its control plane out of reach.
@Injectable()
export class NotificationMutesUtils {
  constructor(private readonly optional: OptionalUtils) {}

  changed(
    muted: readonly MutableNotificationKind[],
    { kind, muted: mute }: NotificationMute,
  ): MutableNotificationKind[] {
    return muted.filter((other) => other !== kind).concat(this.optional.itemsWhen(mute, [kind]));
  }

  readProblemOf(error: unknown): MutesProblem {
    return error instanceof RunnerNotPairedHere ? 'not_paired' : 'unreachable';
  }
}
