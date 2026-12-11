import { Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { AfterAnswer } from '../common.interface';
import { ErrorUtils } from './error.utils';

// Work a route does once its answer is sent: a registration's email, a reset's. The answer goes
// first, in the same time whatever the work finds — whether an email has an account —, and the work
// runs when the response is closed. Nothing of it reaches the caller: a failure is logged in the
// work's words, with what the error is and never what it says, which may name the address. No loop,
// no queue: a process stopped meanwhile loses it, and the person asks again.
@Injectable()
export class AfterAnswerUtils {
  private readonly logger = new Logger(AfterAnswerUtils.name);

  constructor(private readonly errors: ErrorUtils) {}

  run(response: Response, work: AfterAnswer): void {
    response.once('close', () => {
      work
        .run()
        .catch((error: unknown) =>
          this.logger.warn(`${work.failure} (${this.errors.kindOf(error)})`),
        );
    });
  }
}
