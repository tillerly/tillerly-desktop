import { describe, expect, test } from 'vitest';
import { activeEntryOf, PANEL_NAV } from './nav';

describe('PANEL_NAV', () => {
  test('Given the control panel’s header, when it is drawn, then it holds Organizations then Prompt blocks', () => {
    expect(PANEL_NAV.map((item) => [item.to, item.label])).toEqual([
      ['/', 'nav.organizations'],
      ['/prompt-blocks', 'nav.promptBlocks'],
    ]);
  });

  test('Given an address of the panel, when the header marks its entry, then the deepest entry that holds it: Organizations on the organizations and a registry, Prompt blocks on its own', () => {
    const marked = (pathname: string) => activeEntryOf(pathname, PANEL_NAV)?.to ?? null;
    expect(marked('/')).toBe('/');
    expect(marked('/organizations/org-acme')).toBe('/');
    expect(marked('/prompt-blocks')).toBe('/prompt-blocks');
  });
});
