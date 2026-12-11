import { Registry } from '../common/registry';
import { HarnessAdapterMissing } from './harnesses.errors';

// What the Runner knows of each harness, by key: its adapters — the harness specialisation of
// Registry. A new harness is one more in the list; no registry changes.
export abstract class HarnessRegistry<T extends { readonly key: string }> extends Registry<T> {
  protected constructor(harnesses: readonly T[]) {
    super(
      harnesses,
      (harness) => harness.key,
      (key) => new HarnessAdapterMissing(key),
    );
  }
}
