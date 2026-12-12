import type {
  UpdateHarnessConfigurationBody,
  UpdateModelBody,
} from '@tillerly/contracts/harnesses/harnesses.types';
import {
  updateHarnessConfigurationBodySchema,
  updateModelBodySchema,
} from '@tillerly/contracts/harnesses/harnesses.validators';
import { FormResult, parseWith } from '@tillerly/ui/lib/form/form';
import { orNull } from '@/lib/form/form';

// What the controls of the Harness page send, accepted by the contract's own request schemas
// before it is sent: the page refuses what the API would refuse with 400 REQUEST_REJECTED, and
// says so beside the field.

// --- The configuration: each control saves its own field, at once --------------------------------

const defaultModelSchema = updateHarnessConfigurationBodySchema
  .pick({ defaultModelId: true })
  .required();

// The Harness page's controls parsed by the contract's request schemas before they are sent — the
// default model, the login, the CLI's path, a model's switch —: what the API would refuse with
// 400 REQUEST_REJECTED is said beside the field.
//
// "Choose a model" is the empty option: no default model.
export const parseDefaultModelChange = (
  value: string,
): FormResult<UpdateHarnessConfigurationBody> =>
  parseWith(defaultModelSchema, { defaultModelId: orNull(value) });

const authModeSchema = updateHarnessConfigurationBodySchema.pick({ authMode: true }).required();

// The toggle answers '' when its pressed item is pressed again: the schema refuses it, and
// nothing is sent.
export const parseAuthModeChange = (value: string): FormResult<UpdateHarnessConfigurationBody> =>
  parseWith(authModeSchema, { authMode: value });

const binaryPathSchema = updateHarnessConfigurationBodySchema.pick({ binaryPath: true }).required();

// An empty path is null: the API detects the CLI again.
export const parseBinaryPathChange = (value: string): FormResult<UpdateHarnessConfigurationBody> =>
  parseWith(binaryPathSchema, { binaryPath: orNull(value) });

// --- The models: the code's list, each enabled or disabled by the member ---------------------------

// A switch answers on or off; a checkbox could answer 'indeterminate', which is not on.
export const parseEnabledChange = (
  checked: boolean | 'indeterminate',
): FormResult<UpdateModelBody> => parseWith(updateModelBodySchema, { enabled: checked === true });
