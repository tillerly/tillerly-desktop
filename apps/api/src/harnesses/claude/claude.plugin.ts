import type { HarnessPlugin } from '../harness-plugin.interface';
import {
  CLAUDE_DEFAULT_MODEL_KEY,
  CLAUDE_GUIDANCE,
  CLAUDE_HARNESS,
  CLAUDE_MODELS,
} from './claude.constants';

// Claude Code, as the API offers it: the default harness (DEFAULT_HARNESS_KEY), its four models.
export const CLAUDE_PLUGIN: HarnessPlugin = {
  harness: CLAUDE_HARNESS,
  models: CLAUDE_MODELS,
  defaultModelKey: CLAUDE_DEFAULT_MODEL_KEY,
  guidance: CLAUDE_GUIDANCE,
};
