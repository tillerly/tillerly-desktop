import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { renderPage, outsideEveryTenant } from '@/test/render';
import { NotFoundPage } from './NotFoundPage';
import { membersHomeOf } from './way-home';

// Page not found: an address no page answers says so, with the address asked under it and the way
// home it is given.
outsideEveryTenant();

describe('NotFoundPage', () => {
  test('Given an address no page answers, when it opens, then it says so with the address asked, and offers the way home it is given', async () => {
    renderPage(<NotFoundPage home={membersHomeOf('team')} />, { route: '/work/oops' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy();
    expect(screen.getByText('There is nothing at this address.')).toBeTruthy();
    expect(screen.getByText('/work/oops')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to Work' }).getAttribute('href')).toBe('/work');
  });
});
