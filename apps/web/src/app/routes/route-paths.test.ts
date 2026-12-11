import { describe, expect, test } from 'vitest';
import { pathUnder } from './route-paths';

describe('a page’s route under its parent’s', () => {
  test('Given a page of the frame, when it is routed under the tenant, then its path is relative to it', () => {
    expect(pathUnder('/', '/runs/:id')).toBe('runs/:id');
    expect(pathUnder('/', '/work')).toBe('work');
  });

  test('Given a section of Settings, when it is routed under Settings, then its path is relative to Settings', () => {
    expect(pathUnder('/settings', '/settings/runner')).toBe('runner');
    expect(pathUnder('/', '/settings')).toBe('settings');
  });

  test('Given a page outside every tenant, when it is routed from the root, then its path is the same, relative', () => {
    expect(pathUnder('/', '/sign-in')).toBe('sign-in');
  });
});
