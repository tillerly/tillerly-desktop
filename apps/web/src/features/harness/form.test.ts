import { describe, expect, test } from 'vitest';
import {
  parseAuthModeChange,
  parseBinaryPathChange,
  parseDefaultModelChange,
  parseEnabledChange,
} from './form';

// Every body the Harness page sends: the default model, or none for Choose a model; only the auth
// mode, nothing for the pressed one pressed again; the CLI path trimmed, null when emptied; only
// `enabled` for a model.
describe('the configuration controls', () => {
  test('Given Choose a model, when the default model changes, then no default model is sent', () => {
    expect(parseDefaultModelChange('')).toEqual({ ok: true, body: { defaultModelId: null } });
  });

  test('Given a model, when the default model changes, then its id alone is sent', () => {
    expect(parseDefaultModelChange('model-sonnet')).toEqual({
      ok: true,
      body: { defaultModelId: 'model-sonnet' },
    });
  });

  test('Given the API key mode, when the toggle switches, then only the mode is sent', () => {
    expect(parseAuthModeChange('api_key')).toEqual({ ok: true, body: { authMode: 'api_key' } });
  });

  test('Given the pressed mode pressed again, when the toggle answers nothing, then nothing is sent', () => {
    expect(parseAuthModeChange('')).toEqual({ ok: false, invalid: new Set(['authMode']) });
  });

  test('Given an emptied path, when the CLI location is saved, then null is sent: the API detects the CLI', () => {
    expect(parseBinaryPathChange('')).toEqual({ ok: true, body: { binaryPath: null } });
  });

  test('Given a path typed with spaces around it, when it is saved, then the trimmed path is sent', () => {
    expect(parseBinaryPathChange('  /opt/homebrew/bin/claude ')).toEqual({
      ok: true,
      body: { binaryPath: '/opt/homebrew/bin/claude' },
    });
  });
});

describe('the models', () => {
  test('Given a ticked or an unticked box, when a model is enabled, then only enabled is sent', () => {
    expect([
      parseEnabledChange(true),
      parseEnabledChange(false),
      parseEnabledChange('indeterminate'),
    ]).toEqual([
      { ok: true, body: { enabled: true } },
      { ok: true, body: { enabled: false } },
      { ok: true, body: { enabled: false } },
    ]);
  });
});
