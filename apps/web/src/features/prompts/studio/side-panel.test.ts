import { beforeEach, describe, expect, it } from 'vitest';
import {
  draggedShut,
  firstSidePanelOf,
  keepSidePanel,
  openAfterOf,
  readSidePanel,
  SIDE_PANEL_KEY,
  sidePanelOf,
  toggledSideOf,
} from './side-panel';

// The Studio's side panel (D170): nothing kept is no panel, a panel kept is read; the panel open on
// a wide and on a narrow window and once the window crosses `WIDE_PANES`; a button opens, closes
// and replaces; and only a drag from open to nothing is dragged shut.

const sized = (inPixels: number) => ({ asPercentage: inPixels / 10, inPixels });

describe('the Studio’s side panel', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('Given nothing kept, then no panel is open: the document has the room', () => {
    expect(readSidePanel()).toBeNull();
  });

  it('Given a panel kept, then it is the one read; closed, or a word that is no panel, reads as none', () => {
    keepSidePanel('history');
    expect(readSidePanel()).toBe('history');
    keepSidePanel(null);
    expect(readSidePanel()).toBeNull();
    window.localStorage.setItem(SIDE_PANEL_KEY, 'versions');
    expect(readSidePanel()).toBeNull();
    expect(sidePanelOf('blocks')).toBe('blocks');
  });

  it('Given a panel kept, then a wide window opens on it, beside the document; a narrow one opens on none, its panel a sheet that opens when asked', () => {
    keepSidePanel('blocks');
    expect(firstSidePanelOf(true)).toBe('blocks');
    expect(firstSidePanelOf(false)).toBeNull();
  });

  it('Given the window crossing WIDE_PANES, then the kept panel opens beside the document and none over it; on a narrow window, what the document shows changed closes the sheet; nothing else moves', () => {
    keepSidePanel('history');
    const wide = { wide: true, shown: '' };
    const narrow = { wide: false, shown: '' };

    expect(openAfterOf('blocks', wide, narrow)).toBeNull();
    expect(openAfterOf(null, narrow, wide)).toBe('history');
    expect(openAfterOf('history', narrow, { wide: false, shown: '?version=2' })).toBeNull();
    expect(openAfterOf('history', wide, { wide: true, shown: '?version=2' })).toBe('history');
    expect(openAfterOf('blocks', narrow, narrow)).toBe('blocks');
  });

  it('Given a panel’s button, then it opens its panel, closes it when open, and replaces the other', () => {
    expect(toggledSideOf(null, 'blocks')).toBe('blocks');
    expect(toggledSideOf('blocks', 'blocks')).toBeNull();
    expect(toggledSideOf('history', 'blocks')).toBe('blocks');
  });

  it('Given the panel resized, then only a drag from open to nothing is dragged shut', () => {
    expect(draggedShut(sized(0), sized(260))).toBe(true);
    expect(draggedShut(sized(0), undefined)).toBe(false);
    expect(draggedShut(sized(0), sized(0))).toBe(false);
    expect(draggedShut(sized(240), sized(260))).toBe(false);
  });
});
