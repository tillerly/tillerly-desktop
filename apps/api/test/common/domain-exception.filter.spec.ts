import { BadRequestException, HttpException, Logger, NotFoundException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { describe, expect, test, vi } from 'vitest';
import { RequestRejected } from '../../src/common/common.errors';
import { DomainExceptionFilter } from '../../src/common/filters/domain-exception.filter';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { BusyTryAgain } from '../../src/prisma/prisma.errors';
import { MINUTE_MS } from '../../src/common/common.constants';
import { TooManyCodesSent } from '../../src/rate-limit/rate-limit.errors';
import { RunNotFound } from '../../src/runs/runs.errors';
import { RunnerOnAnotherMachine } from '../../src/runners/runners.errors';
import { runnerOnAnotherMachineAnswerSchema } from '../../src/runners/runners.validators';

// What a failed request answers, on the filter and a stand-in response: a domain error with its
// kind's status, its code and message, and no header; a transaction that conflicted every time
// 503 BUSY_TRY_AGAIN with Retry-After (D122), too many codes sent 429 with its wait; a refusal of
// the pipe with its issues; a route Nest does not know 404 ROUTE_NOT_FOUND; body-parser's 413 kept;
// any other failure 500 INTERNAL without its cause, which is logged; a pairing refused for another
// machine saying that machine (D175).
const filter = new DomainExceptionFilter(new ErrorUtils());

// What body-parser throws: an http-errors error with its status and its type of failure.
class BodyParserError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly type: string,
  ) {
    super(message);
  }
}

// What the filter sends for one exception: the status, the headers it sets and the JSON body.
interface Sent {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

const sentFor = (exception: unknown): Sent => {
  const sent: Sent = { status: 0, headers: {}, body: undefined };
  const response = {
    status: (status: number) => {
      sent.status = status;
      return response;
    },
    set: (headers: Record<string, string>) => {
      sent.headers = { ...sent.headers, ...headers };
      return response;
    },
    json: (body: unknown) => {
      sent.body = body;
    },
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  filter.catch(exception, host);
  return sent;
};

// What the filter answers for one exception: the status and the JSON body it sends.
const answerTo = (exception: unknown): Pick<Sent, 'status' | 'body'> => {
  const { status, body } = sentFor(exception);
  return { status, body };
};

describe('DomainExceptionFilter', () => {
  test('Given a domain error, when it is answered, then its kind gives the status and its code and message the body', () => {
    expect(answerTo(new RunNotFound('r1'))).toEqual({
      status: 404,
      body: { code: 'RUN_NOT_FOUND', message: 'Run r1 not found' },
    });
  });

  test('Given a domain error of any kind but busy, when it is answered, then it sets no header', () => {
    expect(sentFor(new RunNotFound('r1')).headers).toEqual({});
  });

  test('Given a transaction that conflicted every time it ran, when it is answered, then it is 503 BUSY_TRY_AGAIN with the seconds to wait in Retry-After (D122)', () => {
    expect(sentFor(new BusyTryAgain())).toEqual({
      status: 503,
      headers: { 'Retry-After': '1' },
      body: {
        code: 'BUSY_TRY_AGAIN',
        message: 'The service is busy with the same data: try again in a moment.',
      },
    });
  });

  test('Given too many codes sent to an email, when it is answered, then it is 429 TOO_MANY_CODES_SENT with the seconds to wait in Retry-After', () => {
    expect(sentFor(new TooManyCodesSent(14 * MINUTE_MS + 500))).toEqual({
      status: 429,
      headers: { 'Retry-After': '841' },
      body: {
        code: 'TOO_MANY_CODES_SENT',
        message: 'Too many codes sent to this email: try again in 15 minutes.',
      },
    });
  });

  test('Given a request the pipe refused, when it is answered, then the body carries the issues', () => {
    const answer = answerTo(
      new RequestRejected('✖ Invalid input', [{ path: 'title', message: 'Invalid input' }]),
    );

    expect(answer).toEqual({
      status: 400,
      body: {
        code: 'REQUEST_REJECTED',
        message: '✖ Invalid input',
        issues: [{ path: 'title', message: 'Invalid input' }],
      },
    });
  });

  test('Given a route Nest does not know, when it is answered, then it is ROUTE_NOT_FOUND', () => {
    expect(answerTo(new NotFoundException('Cannot GET /api/nothing'))).toEqual({
      status: 404,
      body: { code: 'ROUTE_NOT_FOUND', message: 'Cannot GET /api/nothing' },
    });
  });

  test.each([
    {
      failure: 'over the size limit',
      status: 413,
      type: 'entity.too.large',
      said: 'request entity too large',
      answer: { code: 'PAYLOAD_TOO_LARGE', message: 'The body is too large.' },
    },
    {
      failure: 'not JSON',
      status: 400,
      type: 'entity.parse.failed',
      said: 'Unexpected token \'s\', "{"token": secret…" is not valid JSON',
      answer: { code: 'REQUEST_REJECTED', message: 'The body is not JSON.' },
    },
    {
      failure: 'in a charset it does not read',
      status: 415,
      type: 'charset.unsupported',
      said: 'unsupported charset "X-SECRET"',
      answer: { code: 'HTTP_ERROR', message: 'The body could not be read.' },
    },
  ])(
    'Given a body $failure, when Nest hands on what body-parser refused, then its $status is kept and the words are ours, never its message, which may quote the body',
    ({ status, type, said, answer }) => {
      // given: body-parser's error, as Nest's Express adapter hands it on, the cause of an HttpException
      const refused = new HttpException(said, status, {
        cause: new BodyParserError(said, status, type),
      });

      expect(answerTo(refused)).toEqual({ status, body: answer });
    },
  );

  test('Given a path parameter Express could not decode, when Nest hands it on, then it is 400 REQUEST_REJECTED with its own message: no body is quoted', () => {
    const refused = new BadRequestException("Failed to decode param '%FF'", {
      cause: new URIError('URI malformed'),
    });

    expect(answerTo(refused)).toEqual({
      status: 400,
      body: { code: 'REQUEST_REJECTED', message: "Failed to decode param '%FF'" },
    });
  });

  test('Given any other failure, when it is answered, then it is 500 INTERNAL without its cause, and the cause is logged', () => {
    // given
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    // when
    const answer = answerTo(new Error('Connection terminated unexpectedly'));

    // then
    expect(answer).toEqual({ status: 500, body: { code: 'INTERNAL', message: 'Internal error' } });
    expect(logged).toHaveBeenCalledWith(
      'Unexpected failure: Connection terminated unexpectedly',
      expect.any(String),
    );
    logged.mockRestore();
  });
});

describe('DomainExceptionFilter: a refusal that says more (D175)', () => {
  test('Given a pairing refused for another machine of the person, when it is answered, then 409 says the machine, when it was last seen and its running sessions beside its code and message', () => {
    const refusal = new RunnerOnAnotherMachine({
      machine: 'MacBook of Ada',
      lastSeenAt: new Date('2026-11-30T09:00:00.000Z'),
      runningSessions: 2,
    });

    expect(sentFor(refusal)).toEqual({
      status: 409,
      headers: {},
      body: {
        code: 'RUNNER_ON_ANOTHER_MACHINE',
        message: refusal.message,
        machine: 'MacBook of Ada',
        lastSeenAt: '2026-11-30T09:00:00.000Z',
        runningSessions: 2,
      },
    });
    expect(runnerOnAnotherMachineAnswerSchema.parse(sentFor(refusal).body)).toMatchObject({
      machine: 'MacBook of Ada',
    });
  });

  test('Given a machine never seen, when the refusal is answered, then its last sight is null', () => {
    expect(
      sentFor(
        new RunnerOnAnotherMachine({ machine: 'ThinkPad', lastSeenAt: null, runningSessions: 0 }),
      ).body,
    ).toMatchObject({ lastSeenAt: null, runningSessions: 0 });
  });
});
