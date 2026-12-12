import type { AuthScheme } from '@tillerly/contracts/connectors/connectors.types';
import type {
  HarnessConfigurationView,
  ModelView,
} from '@tillerly/contracts/harnesses/harnesses.types';

// The configuration's rules the Models row and the API key form follow: which model is the default,
// what each model's row is — the default, enabled or turned off — and whether its switch is locked,
// and the scheme a harness's API key is stored with.
//
// The default model is the model of every agent of the member: it cannot be turned off here. The API
// does not refuse it: the member's sessions would then run on it all the same.
export const isDefaultModel = (
  model: Pick<ModelView, 'id'>,
  configuration: Pick<HarnessConfigurationView, 'defaultModelId'>,
): boolean => model.id === configuration.defaultModelId;

// A model of the Models row: the default, one enabled that can be made the default, or one
// turned off.
export type ModelRowKind = 'default' | 'enabled' | 'disabled';

export const modelRowOf = (
  model: Pick<ModelView, 'id' | 'enabled'>,
  configuration: Pick<HarnessConfigurationView, 'defaultModelId'>,
): ModelRowKind => {
  if (isDefaultModel(model, configuration)) {
    return 'default';
  }
  return model.enabled ? 'enabled' : 'disabled';
};

// Its switch: the default's cannot be turned off.
export const MODEL_SWITCH_LOCKED: Record<ModelRowKind, boolean> = {
  default: true,
  enabled: false,
  disabled: false,
};

// The API stores a harness API key as a bearer token, whatever is sent (CredentialsService
// .saveForHarness): the credential form asks for that one secret.
export const HARNESS_KEY_SCHEME: AuthScheme = 'bearer';
