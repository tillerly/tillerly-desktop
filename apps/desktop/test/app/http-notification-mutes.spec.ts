import { afterEach, describe, expect, test, vi } from 'vitest';
import { HttpNotificationMutes } from '../../src/app/notifications/http-notification-mutes.adapter';
import { MUTES_TIMEOUT_MS } from '../../src/app/runner-app.constants';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';

// `HttpNotificationMutes`: a request the control plane takes and never answers fails after
// MUTES_TIMEOUT_MS, so that the next one, which waits for it (AppMutesService), is sent.
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('HttpNotificationMutes', () => {
  test('Given a control plane that never answers, when the mutes are read or saved, then each fails after MUTES_TIMEOUT_MS', async () => {
    const timeouts: number[] = [];
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      timeouts.push(ms);
      return AbortSignal.abort(new DOMException('The operation timed out', 'TimeoutError'));
    });
    // As fetch does: it settles only by its signal.
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) =>
      init.signal?.aborted === true
        ? Promise.reject(init.signal.reason as Error)
        : new Promise<Response>(() => undefined),
    );
    const mutes = new HttpNotificationMutes(
      {
        read: () => ({ url: 'https://tillerly.acme.example', token: 'a'.repeat(43) }),
        path: '/nowhere/credentials.json',
      } as unknown as RunnerCredentialsUtils,
      new BearerUtils(),
      new JsonUtils(),
    );

    await expect(mutes.read()).rejects.toThrow('timed out');
    await expect(mutes.save({ muted: [] })).rejects.toThrow('timed out');
    expect(timeouts).toEqual([MUTES_TIMEOUT_MS, MUTES_TIMEOUT_MS]);
  });
});
