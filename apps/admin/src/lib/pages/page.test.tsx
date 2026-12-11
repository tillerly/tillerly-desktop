import { describe, expect, test } from 'vitest';
import { pageOf, pagesIn, parsedPageOf } from './page';
import { platformOrganizationRouteSchema } from './route-params';

const Registry = ({ organizationId }: { organizationId: string }) => <h1>{organizationId}</h1>;

const ORGANIZATIONS = pageOf({ path: '/', place: 'panel' }, () => <h1>Organizations</h1>);
const REGISTRY = parsedPageOf(
  { path: '/organizations/:organizationId', place: 'panel' },
  platformOrganizationRouteSchema,
  ({ organizationId }) => <Registry organizationId={organizationId} />,
);
const SIGN_IN = pageOf({ path: '/sign-in', place: 'outside' }, () => <h1>Sign in</h1>);

describe('a page of the control panel', () => {
  test('Given a registry, when the URL names an organization, then the page renders with it; with a wrong one, there is no page', () => {
    expect(REGISTRY.render({ organizationId: 'org-acme' })?.props).toEqual({
      organizationId: 'org-acme',
    });
    expect(REGISTRY.render({ organizationId: '' })).toBeNull();
    expect(REGISTRY.render({})).toBeNull();
  });

  test('Given the pages, when the frame asks for one place, then it gets those of that place, in order', () => {
    const pages = [SIGN_IN, ORGANIZATIONS, REGISTRY];

    expect(pagesIn(pages, 'panel').map((page) => page.path)).toEqual([
      '/',
      '/organizations/:organizationId',
    ]);
    expect(pagesIn(pages, 'outside').map((page) => page.path)).toEqual(['/sign-in']);
  });
});
