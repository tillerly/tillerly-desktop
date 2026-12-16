import { describe, expect, test } from 'vitest';
import { isPaletteShortcut, paletteOf } from './palette';

// Search or jump (D138): for a member of a team New plan, the sidebar's pages, then the sections of
// Settings, in their order; for a member of no team the teams alone and nothing to start (D51),
// nothing for a person of no organization; ⌘K and Ctrl+K open it, K alone does not.
describe('paletteOf', () => {
  test('Given a member of a team, when the palette opens, then it offers New plan, the pages of the sidebar, then the sections of Settings, in their order (D138)', () => {
    expect(
      paletteOf('team', ['online']).map(({ heading, entries }) => [
        heading,
        entries.map((entry) => entry.to),
      ]),
    ).toEqual([
      ['palette.start', ['/plans/new']],
      [
        'palette.pages',
        [
          '/work',
          '/builder',
          '/plans',
          '/triage',
          '/outcomes',
          '/policies',
          '/prompts',
          '/settings',
        ],
      ],
      [
        'palette.settings',
        [
          '/settings/projects',
          '/settings/connectors',
          '/settings/runner',
          '/settings/worktrees',
          '/settings/harness',
          '/settings/teams',
          '/settings/organization',
        ],
      ],
    ]);
  });

  test('Given a member of no team, when the palette opens, then it offers only the teams and nothing to start (D51); and nothing to a person of no organization', () => {
    expect(
      paletteOf('organization', ['online']).map(({ entries }) => entries.map((entry) => entry.to)),
    ).toEqual([['/settings/teams'], ['/settings/teams']]);
    expect(paletteOf('none', ['online'])).toEqual([]);
  });
});

describe('isPaletteShortcut', () => {
  test.each([
    [{ key: 'k', metaKey: true, ctrlKey: false }, true],
    [{ key: 'K', metaKey: false, ctrlKey: true }, true],
    [{ key: 'k', metaKey: false, ctrlKey: false }, false],
    [{ key: 'j', metaKey: true, ctrlKey: false }, false],
  ])('Given the keys %o, when they are pressed, then they open the palette: %s', (event, opens) => {
    expect(isPaletteShortcut(event)).toBe(opens);
  });
});
