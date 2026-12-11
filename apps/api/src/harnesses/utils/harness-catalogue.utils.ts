import { Injectable } from '@nestjs/common';
import type { HarnessPlugin } from '../harness-plugin.interface';
import { HARNESS_PLUGINS } from '../harness-plugins';
import { DEFAULT_HARNESS } from '../harnesses.constants';
import type { HarnessGuidance } from '../harnesses.types';

// The catalogue, read from the harnesses' plug-ins (D105): what the start ensures, the model of a
// member who chose none, and the names the Harness page says a harness with.
@Injectable()
export class HarnessCatalogueUtils {
  private readonly byKey: ReadonlyMap<string, HarnessPlugin> = new Map(
    HARNESS_PLUGINS.map((plugin) => [plugin.harness.key, plugin]),
  );

  // Every plug-in, in the order of the list.
  all(): readonly HarnessPlugin[] {
    return HARNESS_PLUGINS;
  }

  // The catalogue's default model of a harness; none for a harness no plug-in has any more.
  defaultModelKeyOf(key: string): string | null {
    return this.byKey.get(key)?.defaultModelKey ?? null;
  }

  // A harness no plug-in has any more — a row of the database the code dropped, which cannot run
  // (no descriptor) — is said in the default harness's names, as every harness was before D105.
  guidanceOf(key: string): HarnessGuidance {
    return (this.byKey.get(key) ?? DEFAULT_HARNESS).guidance;
  }
}
