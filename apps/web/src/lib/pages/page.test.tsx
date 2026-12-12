import { describe, expect, test } from 'vitest';
import { pageOf, pagesIn, parsedPageOf } from './page';
import { idRouteSchema } from './route-params';

// A page's descriptor: a page whose path has an id rendered with it, none for a wrong one; the
// pages of each place in the list's order.
const Plan = ({ id }: { id: string }) => <h1>{id}</h1>;

const PLANS = pageOf({ path: '/plans', place: 'frame' }, () => <h1>Plans</h1>);
const PLAN = parsedPageOf({ path: '/plans/:id', place: 'frame' }, idRouteSchema, ({ id }) => (
  <Plan id={id} />
));
const TEAMS = pageOf({ path: '/settings/teams', place: 'settings' }, () => <h1>Teams</h1>);
const JOIN = pageOf({ path: '/join', place: 'outside' }, () => <h1>Join</h1>);

describe('a page of the dashboard', () => {
  test('Given a page whose path has an id, when the URL names one, then the page renders with it; with a wrong one, there is no page', () => {
    expect(PLAN.render({ id: 'plan-refunds' })?.props).toEqual({ id: 'plan-refunds' });
    expect(PLAN.render({ id: '' })).toBeNull();
    expect(PLAN.render({})).toBeNull();
  });

  test('Given the pages, when the frame asks for one place, then it gets the pages of that place, in the order of the list', () => {
    const pages = [JOIN, PLANS, TEAMS, PLAN];

    expect(pagesIn(pages, 'frame').map((page) => page.path)).toEqual(['/plans', '/plans/:id']);
    expect(pagesIn(pages, 'settings').map((page) => page.path)).toEqual(['/settings/teams']);
    expect(pagesIn(pages, 'outside').map((page) => page.path)).toEqual(['/join']);
  });
});
