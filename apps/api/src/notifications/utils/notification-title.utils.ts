import { Injectable } from '@nestjs/common';
import { NOTIFICATION_TITLE_MAX } from '@tillerly/runner/protocol/notifications/notifications.constants';
import { CUT_MARKER } from '../../common/common.constants';
import type { HumanActionView } from '../../work/human-actions/human-actions.types';

// The title of a human action's notification (D158): the first question of a session that
// stopped (D159), else the first line of what it asks — cut to the protocol's bound, the marker
// counted in it; null when it says nothing.
@Injectable()
export class NotificationTitleUtils {
  ofHumanAction(action: HumanActionView): string | null {
    const words = action.stop?.questions[0]?.question ?? action.message.split('\n')[0] ?? '';
    return this.cut(words.trim());
  }

  // The title of a Permission request's notification (D154): what it asks — a command, a tool, a
  // destination —, cut as the others.
  ofPermissionRequest(target: string): string | null {
    return this.cut(target.trim());
  }

  private cut(text: string): string | null {
    return text === ''
      ? null
      : text.length > NOTIFICATION_TITLE_MAX
        ? `${text.slice(0, NOTIFICATION_TITLE_MAX - CUT_MARKER.length)}${CUT_MARKER}`
        : text;
  }
}
