import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Response } from 'express';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { AfterAnswerUtils } from '../../src/common/utils/after-answer.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';

// `AfterAnswerUtils`: work for after the answer runs once the response is closed, not before, and
// once; work that fails is logged in the work's words with the error's kind, never its message,
// which may name an address or a code.
const afterAnswer = new AfterAnswerUtils(new ErrorUtils());

// A response that closes when the test says: what Express emits once the answer is sent.
const responseOf = (): { response: Response; close: () => void } => {
  const emitter = new EventEmitter();
  return {
    response: emitter as unknown as Response,
    close: () => void emitter.emit('close'),
  };
};

const settled = () => new Promise((resolve) => setImmediate(resolve));

afterEach(() => vi.restoreAllMocks());

describe('AfterAnswerUtils', () => {
  test('Given work for after the answer, when the response is not yet closed, then it has not run; once closed, it runs once', async () => {
    const { response, close } = responseOf();
    const run = vi.fn(() => Promise.resolve());

    afterAnswer.run(response, { run, failure: 'A mail was not sent' });
    await settled();
    expect(run).not.toHaveBeenCalled();

    close();
    close();
    await settled();
    expect(run).toHaveBeenCalledTimes(1);
  });

  test('Given work that fails with a message naming an address and a code, when it runs, then the log says the work’s words and the error’s kind, never its message', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { response, close } = responseOf();

    afterAnswer.run(response, {
      run: () => Promise.reject(new Error('rejected <ada@acme.example>, code 123456')),
      failure: "A registration's email was not sent: the person asks again",
    });
    close();
    await settled();

    expect(warn).toHaveBeenCalledWith(
      "A registration's email was not sent: the person asks again (Error)",
    );
  });
});
