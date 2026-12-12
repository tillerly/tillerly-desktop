import { describe, expect, test } from 'vitest';
import { NewTicketFieldsUtils } from '../../src/runs/utils/new-ticket-fields.utils';

// `NewTicketFieldsUtils`: the labels a new bug gets — two, each once when empty or repeated, none
// —, the triage's title of a repository, and the planned ticket's summary format, which starts with
// the repository.
//
// Seen failing before the util shrank.

const fields = new NewTicketFieldsUtils();

describe('NewTicketFieldsUtils.fieldsFor', () => {
  test('Given the Scope label and the label of the Tickets filter, when rendered, then the bug gets both', () => {
    expect(fields.fieldsFor(['team-a', 'checkout'])).toBe(
      'with the labels `team-a` and `checkout`',
    );
  });

  test('Given empty and repeated labels, when rendered, then each label appears once', () => {
    expect(fields.fieldsFor(['', 'checkout', 'checkout'])).toBe('with the label `checkout`');
  });

  test('Given no label, when rendered, then the bug gets none', () => {
    expect(fields.fieldsFor(['', '  '])).toBe('with no label');
  });
});

describe('triageTitleFormatFor', () => {
  test('Given a repository, when rendered, then the title is the repository and the error, and says what each part is', () => {
    const text = fields.triageTitleFormatFor('svc');

    expect(text.split('\n')).toEqual([
      '${repository_name} | Error title',
      '- ${repository_name}: svc',
      '- Error title: a short, human-readable title that includes the error signature',
    ]);
  });
});

describe('plannedSummaryFormat', () => {
  test('Given a planned ticket, when its format is rendered, then it starts with the repository', () => {
    expect(fields.plannedSummaryFormat()).toBe(
      '<repository> | <impacted service> | T<N> - <title>',
    );
  });
});
