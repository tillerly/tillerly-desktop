import { describe, expect, test } from 'vitest';
import { builderTicket } from '@/mocks/fixtures/builder';
import { humanAction } from '@/mocks/fixtures/delivery';
import { selectedActionOf, ticketSummaryOf } from './work-selection';

// The human action Work's detail shows: the one of the URL among the open ones, or the done ones
// while shown; else the first open one; none while nothing waits or the list is not read; and its
// ticket's summary when the Builder holds it in the same project.

const FIRST = humanAction({ id: 'ha-1', message: 'Open the pull request' });
const SECOND = humanAction({ id: 'ha-2', message: 'Reply to the reviewer' });
const DONE = humanAction({ id: 'ha-done', message: 'Paste the reply', done: true });

describe('the human action Work shows', () => {
  test('Given an id in the URL among the open ones, when the detail is chosen, then it is that one', () => {
    expect(selectedActionOf({ id: 'ha-2', open: [FIRST, SECOND], done: undefined })).toBe(SECOND);
  });

  test('Given a done one in the URL while the done ones are shown, when the detail is chosen, then it is that one', () => {
    expect(selectedActionOf({ id: 'ha-done', open: [FIRST], done: [DONE] })).toBe(DONE);
  });

  test('Given no id, or one no longer open, when the detail is chosen, then it is the first open one', () => {
    expect(selectedActionOf({ id: null, open: [FIRST, SECOND], done: undefined })).toBe(FIRST);
    expect(selectedActionOf({ id: 'ha-done', open: [FIRST, SECOND], done: undefined })).toBe(FIRST);
  });

  test('Given nothing open, or the list not read yet, when the detail is chosen, then there is none', () => {
    expect(selectedActionOf({ id: 'ha-1', open: [], done: undefined })).toBeNull();
    expect(selectedActionOf({ id: 'ha-1', open: undefined, done: undefined })).toBeNull();
  });

  test('Given the Builder holds the ticket in the same project, when the detail names it, then it reads its summary; else none', () => {
    const asked = { ticketKey: 'PAYX-1423', projectId: 'project-checkout' };
    const tickets = [builderTicket()];

    expect(ticketSummaryOf(asked, tickets)).toBe('Round the last instalment down like the others');
    expect(ticketSummaryOf({ ticketKey: 'PAYX-1423', projectId: 'other' }, tickets)).toBeNull();
    expect(ticketSummaryOf({ ticketKey: null, projectId: 'project-checkout' }, tickets)).toBeNull();
    expect(ticketSummaryOf(asked, undefined)).toBeNull();
  });
});
