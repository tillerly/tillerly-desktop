import type { HarnessDefaults, ModelDefaults } from './harnesses.interface';
import type { HarnessGuidance } from './harnesses.types';

// A harness's plug-in on the API's side (D105): what the API knows of one harness that the Runner
// never needs — its row of the catalogue, its models and default model, the names the Harness page
// says it with —, from its own folder (<key>/<key>.plugin.ts), and one line in the explicit list
// HARNESS_PLUGINS. What the API schedules on is its descriptor (descriptors/, D96); how the Runner
// runs it, its adapter, and what the two must agree on, the Runner's protocol.
export interface HarnessPlugin {
  // Its row of the catalogue, ensured at every start: only its availability follows the code.
  harness: HarnessDefaults;
  // Its models, ensured in this order (D44).
  models: readonly ModelDefaults[];
  // The model of a member who chose none, one of its models; null: it has none.
  defaultModelKey: string | null;
  guidance: HarnessGuidance;
}
