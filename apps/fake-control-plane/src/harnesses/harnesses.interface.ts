import type { CredentialSummary } from '@tillerly/contracts/credentials/credentials.types';
import type {
  HarnessConfigurationView,
  HarnessUsageView,
  HarnessView,
  ModelView,
} from '@tillerly/contracts/harnesses/harnesses.types';

// What differs of a harness from one change to the next: the rest is the catalogue's.
export interface HarnessParts {
  selected: boolean;
  configuration: HarnessConfigurationView;
  models: ModelView[];
  credential: CredentialSummary | null;
}

// The harnesses of a tenant in the fake's memory, and the plan usage of each, by its id.
export interface HarnessesState {
  harnesses: HarnessView[];
  usages: Map<string, HarnessUsageView>;
}
