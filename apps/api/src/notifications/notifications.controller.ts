import { Controller, Sse, UseGuards } from '@nestjs/common';
import type { Observable } from 'rxjs';
import {
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import { CurrentRunnerOf } from '../runners/current-runner.decorator';
import { RunnerTokenGuard } from '../runners/runner-token.guard';
import type { PairedRunnerRef } from '../runners/runners.interface';
import type { NotificationStreamEvent } from './notifications.interface';
import { NotificationsService } from './notifications.service';

// GET /api/runner/notifications (D158): the stream of what waits for the member, which their
// Runner app opens with its Runner's token (read from credentials.json, the same user) beside the
// jobs' stream — never refused as a second connection, and open while the Runner is stopped —, its
// first event the count of what waits, when something does (D161). A GET that writes nothing.
@Controller(RUNNER_PATH)
@SignedInByToken()
@UseGuards(RunnerTokenGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Sse(RUNNER_ROUTES.notifications)
  stream(@CurrentRunnerOf() runner: PairedRunnerRef): Observable<NotificationStreamEvent> {
    return this.notifications.open(runner);
  }
}
