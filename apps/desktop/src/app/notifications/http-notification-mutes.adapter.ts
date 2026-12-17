import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { BearerUtils } from '../../common/utils/bearer.utils';
import { JsonUtils } from '../../common/utils/json.utils';
import { ApiRefused, RunnerNotPairedHere } from '../../control-plane/control-plane.errors';
import { RunnerCredentialsUtils } from '../../control-plane/utils/runner-credentials.utils';
import type { NotificationMutes } from '@tillerly/contracts/notifications/notifications.types';
import { notificationMutesSchema } from '@tillerly/contracts/notifications/notifications.validators';
import {
  API_PREFIX,
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { MUTES_TIMEOUT_MS } from '../runner-app.constants';
import { NotificationMutesStore } from './notification-mutes.port';

// GET and PUT /api/runner/notification-mutes (D161), with the Runner's token as its credentials
// hold it — read again at each call, as the stream does —, the answer read with the protocol's schema.
// Not paired: RunnerNotPairedHere; refused or unreadable: ApiRefused. One with no answer fails after
// MUTES_TIMEOUT_MS: the mutes' requests run one at a time, and the next waits for it.
@Injectable()
export class HttpNotificationMutes extends NotificationMutesStore {
  constructor(
    private readonly credentials: RunnerCredentialsUtils,
    private readonly bearer: BearerUtils,
    private readonly json: JsonUtils,
  ) {
    super();
  }

  read(): Promise<NotificationMutes> {
    return this.call('GET', null);
  }

  save(mutes: NotificationMutes): Promise<NotificationMutes> {
    return this.call('PUT', JSON.stringify({ muted: mutes.muted }));
  }

  private async call(method: 'GET' | 'PUT', body: string | null): Promise<NotificationMutes> {
    const paired = assertFound(
      this.credentials.read(),
      () => new RunnerNotPairedHere(this.credentials.path),
    );
    const response = await fetch(
      `${paired.url}/${API_PREFIX}/${RUNNER_PATH}/${RUNNER_ROUTES.notificationMutes}`,
      {
        method,
        headers: {
          Authorization: this.bearer.headerOf(paired.token),
          'Content-Type': 'application/json',
        },
        body,
        signal: AbortSignal.timeout(MUTES_TIMEOUT_MS),
      },
    );
    const text = await response.text();
    assertNoRefusal(response.ok ? null : new ApiRefused(response.status, null, 'no mutes'));
    return assertFound(
      this.json.parseText({ text, schema: notificationMutesSchema }),
      () => new ApiRefused(response.status, null, 'mutes unreadable'),
    );
  }
}
