import { describe, expect, test } from 'vitest';
import { DestinationsUtils } from '../../src/egress/utils/destinations.utils';

// `DestinationsUtils` (D133): the destinations of a confined session counted and reported — the
// refused first, then by connections, each with its first and last time; a destination refused once
// staying refused; 500 kept, the refused among them, and the others counted.

const destinations = new DestinationsUtils();
const at = (second: number) => new Date(Date.UTC(2026, 10, 11, 10, 0, second));

describe('DestinationsUtils: the destinations of a session (D133)', () => {
  test('Given connections to two hosts and one refused, when the report is made, then the refused comes first, then the most connected, each with its first and last time', () => {
    const book = destinations.bookOf();
    destinations.record(book, { host: 'pypi.org', port: 443, at: at(1), refused: null });
    destinations.record(book, { host: 'registry.npmjs.org', port: 443, at: at(2), refused: null });
    destinations.record(book, { host: 'registry.npmjs.org', port: 443, at: at(3), refused: null });
    destinations.record(book, {
      host: 'bitbucket.org',
      port: 443,
      at: at(4),
      refused: 'unreachable_host',
    });

    expect(destinations.reportOf(book, 'confined')).toEqual({
      mode: 'confined',
      destinations: [
        {
          host: 'bitbucket.org',
          port: 443,
          connections: 1,
          firstAt: at(4).toISOString(),
          lastAt: at(4).toISOString(),
          refused: 'unreachable_host',
        },
        {
          host: 'registry.npmjs.org',
          port: 443,
          connections: 2,
          firstAt: at(2).toISOString(),
          lastAt: at(3).toISOString(),
          refused: null,
        },
        {
          host: 'pypi.org',
          port: 443,
          connections: 1,
          firstAt: at(1).toISOString(),
          lastAt: at(1).toISOString(),
          refused: null,
        },
      ],
      otherDestinations: 0,
    });
  });

  test('Given a destination refused once, when it is asked again, then it stays refused', () => {
    const book = destinations.bookOf();
    destinations.record(book, { host: 'localhost', port: 80, at: at(1), refused: 'loopback' });
    destinations.record(book, { host: 'localhost', port: 80, at: at(2), refused: null });

    expect(destinations.reportOf(book, 'confined').destinations[0]).toMatchObject({
      connections: 2,
      refused: 'loopback',
    });
  });

  test('Given more destinations than a run keeps, when the report is made, then 500 are kept, the refused among them, and the others counted', () => {
    const book = destinations.bookOf();
    for (let index = 0; index < 600; index += 1) {
      destinations.record(book, { host: `h${index}.test`, port: 443, at: at(0), refused: null });
    }
    destinations.record(book, {
      host: '169.254.169.254',
      port: 80,
      at: at(1),
      refused: 'link_local',
    });

    const report = destinations.reportOf(book, 'confined');

    expect(report.destinations).toHaveLength(500);
    expect(report.destinations[0]).toMatchObject({
      host: '169.254.169.254',
      refused: 'link_local',
    });
    expect(report.otherDestinations).toBe(101);
  });
});
