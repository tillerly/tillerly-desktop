import { Injectable } from '@nestjs/common';
import type { TtlEntry, TtlOptions } from '../common.interface';

// A cache in memory, one rule for every one of them: the entries are the caller's — a map it
// holds, by key —, this util only reads and writes them. A promise is kept as it is, so that the
// callers that ask meanwhile share one reading.
@Injectable()
export class TtlCacheUtils {
  // The value kept for the key until it expires; else the one `make` gives, kept for ttlMs from now.
  kept<V>(
    entries: Map<string, TtlEntry<V>>,
    key: string,
    make: () => V,
    { ttlMs, now = Date.now() }: TtlOptions,
  ): V {
    const entry = entries.get(key);
    return entry !== undefined && now < entry.expiresAt
      ? entry.value
      : this.keep(entries, key, make(), { ttlMs, now });
  }

  // Keeps a value for the key, for ttlMs from now: 0 keeps it until it is asked again.
  keep<V>(
    entries: Map<string, TtlEntry<V>>,
    key: string,
    value: V,
    { ttlMs, now = Date.now() }: TtlOptions,
  ): V {
    entries.set(key, { value, expiresAt: now + ttlMs });
    return value;
  }

  // What was kept for the key, expired or not: what a reading that failed falls back on.
  lastOf<V>(entries: ReadonlyMap<string, TtlEntry<V>>, key: string): V | undefined {
    return entries.get(key)?.value;
  }
}
