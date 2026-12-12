import { describe, expect, test } from 'vitest';
import { meView } from '@/mocks/fixtures/members';
import { pageWordsOf } from './page-words';

// Settings › Organization's words by the tenant shown: Personal settings in the person's own
// tenant, the organization's words in an organization's, or with no tenant or one not theirs.
describe("Settings › Organization's words, by the tenant shown", () => {
  test("Given a person's own tenant, then the page reads Personal settings", () => {
    expect(pageWordsOf(meView(), 'tenant-ada')).toEqual({
      title: 'personalPage.title',
      description: 'personalPage.description',
    });
  });

  test("Given an organization's tenant, then the page keeps the organization's words", () => {
    expect(pageWordsOf(meView(), 'org-acme')).toEqual({
      title: 'page.title',
      description: 'page.description',
    });
  });

  test("Given no tenant, or one not the person's, then the page reads as an organization's", () => {
    expect(pageWordsOf(meView(), undefined).title).toBe('page.title');
    expect(pageWordsOf(meView(), 'tenant-of-another').title).toBe('page.title');
  });
});
