import type { HarnessPlugin } from '../harness-plugin.interface';
import { CODEX_GUIDANCE, CODEX_HARNESS } from './codex.constants';

// OpenAI Codex, announced: a row of the catalogue with no models until it is built.
export const CODEX_PLUGIN: HarnessPlugin = {
  harness: CODEX_HARNESS,
  models: [],
  defaultModelKey: null,
  guidance: CODEX_GUIDANCE,
};
