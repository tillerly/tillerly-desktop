import { describe, expect, test } from 'vitest';
import { SseUtils } from '../../src/runner-app/utils/sse.utils';

// The events of the Runner's GET /watch, as they arrive in chunks.
const sse = new SseUtils();

describe('reading the control socket’s events', () => {
  test('Given a chunk holding a whole event and the start of another, when it is read, then the whole one is taken and the rest waits', () => {
    const first = sse.split('event: status\ndata: {"a":1}\n\nevent: status\ndata: {"a"', 'status');

    expect(first).toEqual({ data: ['{"a":1}'], rest: 'event: status\ndata: {"a"' });
    expect(sse.split(`${first.rest}:2}\n\n`, 'status')).toEqual({ data: ['{"a":2}'], rest: '' });
  });

  test('Given an event of another name, when it is read, then it is left out', () => {
    expect(sse.split('event: ping\ndata: {}\n\n', 'status').data).toEqual([]);
  });
});
