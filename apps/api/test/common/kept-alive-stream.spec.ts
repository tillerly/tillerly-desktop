import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { KeptAliveStreamUtils } from '../../src/common/utils/kept-alive-stream.utils';

// `KeptAliveStreamUtils` (D194), the skeleton of the Runner's stream and of its app's: its first
// events, then what is pushed, the comment between them every keepaliveMs; closed once, by this
// side's end or by its subscriber leaving.

const KEEPALIVE = 'keepalive';
const EVERY_MS = 1_000;
const streams = new KeptAliveStreamUtils();

describe('KeptAliveStreamUtils: a stream kept alive until either side closes it', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('Given a stream opened, when events are pushed and time passes, then it reads its first events, the pushed ones, and the comment every keepaliveMs', () => {
    const stream = streams.of({
      first: of('waiting'),
      keepalive: KEEPALIVE,
      keepaliveMs: EVERY_MS,
      closed: () => undefined,
    });
    const read: string[] = [];
    const subscription = stream.events.subscribe((event) => read.push(event));

    stream.push('job');
    vi.advanceTimersByTime(EVERY_MS * 2);
    stream.push('cancel');

    expect(read).toEqual(['waiting', 'job', KEEPALIVE, KEEPALIVE, 'cancel']);
    subscription.unsubscribe();
  });

  test('Given a stream opened, when this side ends it, then it completes, its close is called once, and nothing is read after', () => {
    const closed = vi.fn();
    const stream = streams.of({ first: of(), keepalive: KEEPALIVE, keepaliveMs: EVERY_MS, closed });
    const read: string[] = [];
    let completed = false;
    stream.events.subscribe({
      next: (event) => read.push(event),
      complete: () => {
        completed = true;
      },
    });

    stream.end();
    stream.end();
    stream.push('late');
    vi.advanceTimersByTime(EVERY_MS * 3);

    expect(completed).toBe(true);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(read).toEqual([]);
  });

  test('Given a stream opened, when its subscriber leaves, then its close is called once and no comment is written after', () => {
    const closed = vi.fn();
    const stream = streams.of({ first: of(), keepalive: KEEPALIVE, keepaliveMs: EVERY_MS, closed });
    const read: string[] = [];
    const subscription = stream.events.subscribe((event) => read.push(event));

    vi.advanceTimersByTime(EVERY_MS);
    subscription.unsubscribe();
    vi.advanceTimersByTime(EVERY_MS * 3);

    expect(read).toEqual([KEEPALIVE]);
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
