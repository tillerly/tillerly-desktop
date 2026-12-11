import { raise } from './assert';
import type { DomainError } from './domain-error';

// What a process knows of one kind of plug-in, by key: the harnesses' descriptors and adapters
// (HarnessRegistry), a ticket tracker by its kind, a code host or a CI provider by the connector of
// its credential. A new one is one more entry in the list it is built from — a plug-in's port binding
// (ConnectorsModule.forPlugins in the API) or a module's factory —, never a change here. A key
// missing is the kind's own refusal.
export class Registry<T> {
  private readonly byKey: ReadonlyMap<string, T>;

  constructor(
    entries: readonly T[],
    keyOf: (entry: T) => string,
    private readonly missing: (key: string) => DomainError,
  ) {
    this.byKey = new Map(entries.map((entry) => [keyOf(entry), entry]));
  }

  has(key: string): boolean {
    return this.byKey.has(key);
  }

  find(key: string): T | null {
    return this.byKey.get(key) ?? null;
  }

  get(key: string): T {
    return this.byKey.get(key) ?? raise(this.missing(key));
  }

  // Every entry, in the order of its list.
  all(): T[] {
    return [...this.byKey.values()];
  }
}
