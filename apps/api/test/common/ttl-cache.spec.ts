import { describe, expect, test } from 'vitest';
import type { TtlEntry } from '../../src/common/common.interface';
import { TtlCacheUtils } from '../../src/common/utils/ttl-cache.utils';

// `TtlCacheUtils`, a cache in memory whose entries are the caller's map: a value kept until it
// expires, then made again; a promise kept shared by the callers meanwhile; a value kept for no
// time made again, what was kept still readable as the last.

const caches = new TtlCacheUtils();

describe('TtlCacheUtils: a cache in memory, the entries the caller’s', () => {
  test('Given a value kept, when it is asked before it expires, then it is the one kept; after, it is made again', () => {
    const entries = new Map<string, TtlEntry<number>>();
    let made = 0;
    const make = () => ++made;

    expect(caches.kept(entries, 'site', make, { ttlMs: 1_000, now: 0 })).toBe(1);
    expect(caches.kept(entries, 'site', make, { ttlMs: 1_000, now: 999 })).toBe(1);
    expect(caches.kept(entries, 'site', make, { ttlMs: 1_000, now: 1_000 })).toBe(2);
  });

  test('Given a promise kept, when it is asked meanwhile, then the callers share the one reading', async () => {
    const entries = new Map<string, TtlEntry<Promise<string[]>>>();
    let readings = 0;
    const make = () => Promise.resolve([`reading ${++readings}`]);

    const [first, second] = await Promise.all([
      caches.kept(entries, 'claude', make, { ttlMs: 1_000 }),
      caches.kept(entries, 'claude', make, { ttlMs: 1_000 }),
    ]);

    expect(first).toStrictEqual(['reading 1']);
    expect(second).toBe(first);
  });

  test('Given a reading kept on success that fails, when it is asked again before it would expire, then the failure answered the fallback and the next asks again', async () => {
    const entries = new Map<string, TtlEntry<Promise<string[]>>>();
    const answers = [Promise.reject(new Error('refused')), Promise.resolve(['account-1'])];
    let readings = 0;
    const read = () => answers[readings++] ?? Promise.reject(new Error('one reading too many'));

    const failed = await caches.keptOnSuccess(
      entries,
      'member:github',
      { read, failed: [] },
      { ttlMs: 1_000 },
    );
    const second = await caches.keptOnSuccess(
      entries,
      'member:github',
      { read, failed: [] },
      { ttlMs: 1_000 },
    );
    const third = await caches.keptOnSuccess(
      entries,
      'member:github',
      { read, failed: [] },
      { ttlMs: 1_000 },
    );

    expect(failed).toStrictEqual([]);
    expect(second).toStrictEqual(['account-1']);
    expect(third).toBe(second);
    expect(readings).toBe(2);
  });

  test('Given a value kept for no time, when it is asked again, then it is made again; what was kept stays readable', () => {
    const entries = new Map<string, TtlEntry<string>>();
    caches.keep(entries, 'site', 'last', { ttlMs: 0, now: 5 });

    expect(caches.lastOf(entries, 'site')).toBe('last');
    expect(caches.kept(entries, 'site', () => 'new', { ttlMs: 1_000, now: 5 })).toBe('new');
    expect(caches.lastOf(entries, 'nothing')).toBeUndefined();
  });
});
