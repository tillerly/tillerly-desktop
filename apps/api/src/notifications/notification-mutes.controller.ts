import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import type { NotificationMutes } from '@tillerly/runner/protocol/notifications/notifications.types';
import { notificationMutesSchema } from '@tillerly/runner/protocol/notifications/notifications.validators';
import {
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import { CurrentRunnerOf } from '../runners/current-runner.decorator';
import { RunnerTokenGuard } from '../runners/runner-token.guard';
import type { PairedRunnerRef } from '../runners/runners.interface';
import { SettingsService } from '../settings/settings.service';

// GET and PUT /api/runner/notification-mutes (D161): the member's mutes, which their Runner app
// reads and writes with its Runner's token from its Notifications section — the same on each of their
// machines, kept in members_settings. PUT replaces them whole; a kind no member mutes is refused (400).
@Controller(RUNNER_PATH)
@SignedInByToken()
@UseGuards(RunnerTokenGuard)
export class NotificationMutesController {
  constructor(private readonly settings: SettingsService) {}

  @Get(RUNNER_ROUTES.notificationMutes)
  mutes(@CurrentRunnerOf() runner: PairedRunnerRef): Promise<NotificationMutes> {
    return this.settings.mutesOf(runner.userId);
  }

  @Put(RUNNER_ROUTES.notificationMutes)
  save(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Body(new ZodValidationPipe(notificationMutesSchema)) body: NotificationMutes,
  ): Promise<NotificationMutes> {
    return this.settings.saveMutes(runner.userId, body);
  }
}
