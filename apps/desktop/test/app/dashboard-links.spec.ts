import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { DashboardLinksUtils } from '../../src/app/utils/dashboard-links.utils';

// The page of the dashboard's window a link names (D180): tillerly://join#… and tillerly://password#…
// alone, a notification's path (D158).
const links = new DashboardLinksUtils(new OptionalUtils());

describe('DashboardLinksUtils', () => {
  test('Given a link of the hand-off page, when it is read, then it opens its page with its fragment, never its query', () => {
    expect(links.outsidePathOf('tillerly://join#token-1')).toBe('/join#token-1');
    expect(links.outsidePathOf('tillerly://password/#token-2')).toBe('/password#token-2');
    expect(links.outsidePathOf('tillerly://JOIN?act=1#token-3')).toBe('/join#token-3');
  });

  test('Given a link of another page or scheme, when it is read, then it opens nothing', () => {
    expect(links.outsidePathOf('tillerly://settings/runner?code=K7QX-M2PA')).toBeNull();
    expect(links.outsidePathOf('tillerly://runner#x')).toBeNull();
    expect(links.outsidePathOf('https://join#x')).toBeNull();
    expect(links.outsidePathOf('not a link')).toBeNull();
  });

  test('Given a notification’s link, when it is read, then the window opens its path, query and fragment on its own origin', () => {
    expect(links.pathOf('http://127.0.0.1:5173/work/ha-1?tab=log#end')).toBe(
      '/work/ha-1?tab=log#end',
    );
    expect(links.pathOf('nonsense')).toBe('/');
  });

  test('Given the page the window shows, when Open Tillerly is asked, then a page a link from outside opened goes to the root — it offers no way into the dashboard —; any other page, or no window, stays as it is', () => {
    expect(links.openedFrom('/join')).toBe('/');
    expect(links.openedFrom('/password')).toBe('/');
    expect(links.openedFrom('/t/acme/work')).toBeNull();
    expect(links.openedFrom('/')).toBeNull();
    expect(links.openedFrom(null)).toBeNull();
  });
});
