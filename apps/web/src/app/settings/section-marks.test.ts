import { describe, expect, test } from 'vitest';
import { sectionMarkOf } from './section-marks';
import type { Alert } from '@tillerly/contracts/overview/overview.types';

// The mark of a section of Settings (D138): the glyph of the most severe alert that leads to it,
// none when none does, and nothing while the alerts are not read.
const CONNECTORS = '/settings/connectors';

const alertOf = (level: Alert['level'], link: string): Alert => ({
  level,
  title: 'A title',
  message: 'A message.',
  link,
  action: null,
});

describe('sectionMarkOf', () => {
  test('Given alerts most severe first, when a section is drawn, then it carries the glyph of the first that leads to it, and none when none does', () => {
    const alerts = [alertOf('error', CONNECTORS), alertOf('warning', CONNECTORS)];

    expect(sectionMarkOf(alerts, CONNECTORS)).toBe('failed');
    expect(sectionMarkOf([alertOf('warning', CONNECTORS)], CONNECTORS)).toBe('needs-you');
    expect(sectionMarkOf(alerts, '/settings/projects')).toBeNull();
  });

  test('Given an alert whose Fix it is a connector’s own panel, when the sections are drawn, then it marks Connectors, and no section whose path merely begins the same', () => {
    const alerts = [alertOf('error', `${CONNECTORS}/conn-github`)];

    expect(sectionMarkOf(alerts, CONNECTORS)).toBe('failed');
    expect(sectionMarkOf(alerts, '/settings/connector')).toBeNull();
  });

  test('Given the alerts not read, when a section is drawn, then it carries nothing', () => {
    expect(sectionMarkOf(undefined, CONNECTORS)).toBeNull();
  });
});
