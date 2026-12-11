import { Registry } from '../../common/registry';
import { HarnessAdapterMissing } from '../harnesses.errors';

// What the API knows of each harness, by key: its descriptors — the harness specialisation of
// Registry (the Runner has its own, of its adapters). A new harness is one more in the list; no
// registry changes.
export abstract class HarnessRegistry<T extends { readonly key: string }> extends Registry<T> {
  protected constructor(harnesses: readonly T[]) {
    super(
      harnesses,
      (harness) => harness.key,
      (key) => new HarnessAdapterMissing(key),
    );
  }
}
