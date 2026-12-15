import { describe, expect, test } from 'vitest';
import type { ControlPlaneEvent } from '../../src/control-plane/control-plane.interface';
import { SseParserUtils } from '../../src/control-plane/utils/sse-parser.utils';

// SseParserUtils.parse over the stream Nest writes: every event read once, the keep-alive comment
// not one, whether the stream comes whole, split at every position or a character at a time; data
// over several lines joined by a newline; an event not finished waiting in the rest.

const sse = new SseParserUtils();

// What Nest writes: a blank line when the headers go, then each event with its id, a keep-alive
// comment between them.
const STREAM = [
  '\n',
  'event: job\nid: 1\ndata: {"runId":"run-1","prompt":"Ünïcode, a line\\nand more"}\n\n',
  ': keepalive\n\n',
  'event: cancel\nid: 2\ndata: {"runId":"run-1"}\n\n',
].join('');

const EXPECTED: ControlPlaneEvent[] = [
  { type: 'job', data: '{"runId":"run-1","prompt":"Ünïcode, a line\\nand more"}' },
  { type: 'cancel', data: '{"runId":"run-1"}' },
];

// Feeds the parser the text in these pieces, as the caller does: the rest of one with the next.
const readInPieces = (pieces: string[]): ControlPlaneEvent[] => {
  let rest = '';
  let events: ControlPlaneEvent[] = [];
  for (const piece of pieces) {
    const parsed = sse.parse(`${rest}${piece}`);
    rest = parsed.rest;
    events = events.concat(parsed.events);
  }
  return events;
};

describe('SseParserUtils.parse', () => {
  test('Given the whole stream in one chunk, when parsed, then every event is read and the comment is not one', () => {
    expect(sse.parse(STREAM)).toEqual({ events: EXPECTED, rest: '' });
  });

  test('Given the stream split in two at every position, when parsed piece by piece, then the same events are read, once each', () => {
    for (let at = 0; at <= STREAM.length; at += 1) {
      expect(readInPieces([STREAM.slice(0, at), STREAM.slice(at)])).toEqual(EXPECTED);
    }
  });

  test('Given the stream one character at a time, when parsed, then the same events are read', () => {
    expect(readInPieces(Array.from(STREAM))).toEqual(EXPECTED);
  });

  test.each([
    ['\\r\\n', '\r\n'],
    ['\\r', '\r'],
  ])(
    'Given lines that end in %s, split between every character, when parsed, then the events are read',
    (_, ending) => {
      // A final \r may be half of a \r\n: the next keep-alive settles it.
      const stream = `${STREAM}: keepalive\n\n`.replaceAll('\n', ending);

      expect(sse.parse(stream).events).toEqual(EXPECTED);
      expect(readInPieces(Array.from(stream))).toEqual(EXPECTED);
    },
  );

  test('Given an event whose data spans several lines, when parsed, then they are joined by a newline', () => {
    expect(sse.parse('data: first\ndata:second\n\n').events).toEqual([
      { type: 'message', data: 'first\nsecond' },
    ]);
  });

  test('Given an event not finished yet, when parsed, then it waits in the rest', () => {
    expect(sse.parse('event: job\ndata: {"runId"')).toEqual({
      events: [],
      rest: 'event: job\ndata: {"runId"',
    });
  });
});
