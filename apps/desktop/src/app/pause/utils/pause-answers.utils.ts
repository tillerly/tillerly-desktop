import { Injectable } from '@nestjs/common';
import { JsonUtils } from '../../../common/utils/json.utils';
import type { ForwardedAnswer } from '../../dashboard/dashboard.interface';
import { PAUSE_ROUTE } from '../pause.constants';
import { pausedSchema } from '../pause.validators';

// What the API's answers say of the pause (D204): whether the person's sessions are paused, and which
// answer — the tray's own request or the dashboard's, both forwarded by the main process — changed it.
@Injectable()
export class PauseAnswersUtils {
  constructor(private readonly json: JsonUtils) {}

  // Null for a refusal, and for an API older than the pause.
  pausedOf(status: number, text: string): boolean | null {
    const read = this.json.parseText({ text, schema: pausedSchema });
    return this.succeeded(status) ? (read?.paused ?? null) : null;
  }

  changesThePause({ route, status }: ForwardedAnswer): boolean {
    return (
      route.method === PAUSE_ROUTE.method &&
      route.path === PAUSE_ROUTE.path &&
      this.succeeded(status)
    );
  }

  private succeeded(status: number): boolean {
    return status >= 200 && status < 300;
  }
}
