import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  BODY_REFUSALS,
  BODY_UNREADABLE,
  DOMAIN_ERROR_STATUS,
  INTERNAL_ERROR,
  RETRY_AFTER_HEADER,
  ROUTE_NOT_FOUND,
} from '../common.constants';
import { parserErrorSchema } from '../common.validators';
import type { StatusAnswer } from '../common.interface';
import { BusyError, DomainError, TooManyUntilError } from '../domain-error';
import { ErrorUtils } from '../utils/error.utils';

// The codes of what Nest, body-parser and the rate limit (ThrottlerGuard) refuse themselves, before
// any route runs.
const HTTP_CODES: Partial<Record<number, string>> = {
  [HttpStatus.NOT_FOUND]: ROUTE_NOT_FOUND,
  [HttpStatus.BAD_REQUEST]: 'REQUEST_REJECTED',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'PAYLOAD_TOO_LARGE',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
};

// Every refusal answers { code, message }. A domain error says what kind of refusal it is, and
// DOMAIN_ERROR_STATUS says what that is in HTTP; a busy one, or one refused until a moment, says too
// when to ask again (Retry-After).
// Anything else that reaches here is a bug: logged with its cause, answered 500 without it.
@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('DomainExceptionFilter');

  constructor(private readonly errors: ErrorUtils) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, answer } = this.answerOf(exception);
    response.status(status).set(this.headersOf(exception)).json(answer);
  }

  private headersOf(exception: unknown): Record<string, string> {
    return exception instanceof BusyError || exception instanceof TooManyUntilError
      ? { [RETRY_AFTER_HEADER]: String(exception.retryAfterSeconds) }
      : {};
  }

  private answerOf(exception: unknown): StatusAnswer {
    if (exception instanceof DomainError) {
      return { status: DOMAIN_ERROR_STATUS[exception.kind], answer: exception.answer() };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      return {
        status,
        answer: { code: HTTP_CODES[status] ?? 'HTTP_ERROR', message: this.messageOf(exception) },
      };
    }
    this.logger.error(
      `Unexpected failure: ${this.errors.messageOf(exception)}`,
      exception instanceof Error ? exception.stack : undefined,
    );
    return { status: HttpStatus.INTERNAL_SERVER_ERROR, answer: INTERNAL_ERROR };
  }

  // What a refusal of Nest's says: its own message; for a body body-parser could not read, which Nest
  // hands on as an HttpException with body-parser's error as its cause, words of ours, that error's
  // message quoting the body.
  private messageOf(exception: HttpException): string {
    const parserError = parserErrorSchema.safeParse(exception.cause);
    return parserError.success
      ? (BODY_REFUSALS[parserError.data.type] ?? BODY_UNREADABLE)
      : exception.message;
  }
}
