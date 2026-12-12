import { describe, expect, test } from 'vitest';
import { isDefaultModel, MODEL_SWITCH_LOCKED, modelRowOf } from './configuration';
import type { ModelView } from '@tillerly/contracts/harnesses/harnesses.types';

// The Models row (`modelRowOf`, `isDefaultModel`): the default locked on, an enabled model offered
// as the default, one turned off not; a default turned off still the default; none with no default.
const OPUS: ModelView = {
  id: 'model-opus',
  key: 'claude-opus-5-5',
  name: 'Claude Opus 5.5',
  enabled: true,
};
const HAIKU: ModelView = {
  id: 'model-haiku',
  key: 'claude-haiku-4-5-20251001',
  name: 'Claude Haiku 4.5',
  enabled: false,
};

describe('modelRowOf', () => {
  test('Given the default, an enabled model and one turned off, when the Models row draws them, then the default is locked on, the enabled one can be made the default, the other offers nothing', () => {
    const configuration = { defaultModelId: 'model-opus' };
    expect(modelRowOf(OPUS, configuration)).toBe('default');
    expect(modelRowOf({ id: 'model-sonnet', enabled: true }, configuration)).toBe('enabled');
    expect(modelRowOf(HAIKU, configuration)).toBe('disabled');
    expect(MODEL_SWITCH_LOCKED).toEqual({ default: true, enabled: false, disabled: false });
  });

  test('Given a default model turned off, when its row is drawn, then it is still the default', () => {
    expect(modelRowOf(HAIKU, { defaultModelId: 'model-haiku' })).toBe('default');
  });
});

describe('isDefaultModel', () => {
  test('Given the default model, when its row is drawn, then it is the default; another model is not', () => {
    expect([
      isDefaultModel(OPUS, { defaultModelId: 'model-opus' }),
      isDefaultModel(HAIKU, { defaultModelId: 'model-opus' }),
    ]).toEqual([true, false]);
  });

  test('Given no default model, when the rows are drawn, then none is the default', () => {
    expect(isDefaultModel(OPUS, { defaultModelId: null })).toBe(false);
  });
});
