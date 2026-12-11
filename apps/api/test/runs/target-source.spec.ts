import { describe, expect, expectTypeOf, test } from 'vitest';
import type { TargetSource, TargetTicket } from '../../src/runs/runs.types';
import { targetSourceSchema } from '../../src/runs/runs.validators';
import { followUpKindSchema } from '../../src/work/work.validators';

// The sources of a resolver session's ticket are named twice: by each kind of TargetTicket, and by
// targetSourceSchema, the schema the dashboard's TicketView.resumeAs is read with (D177). A source
// added to one and not the other fails here.
describe('The sources of a resolver session’s ticket', () => {
  test('Given the kinds of TargetTicket, when their sources are read, then they are those of targetSourceSchema', () => {
    expectTypeOf<TargetTicket['source']>().toEqualTypeOf<TargetSource>();
    expect(targetSourceSchema.options).toStrictEqual(['plan', 'review', 'fix_build', 'resume']);
  });

  test('Given a follow-up of a ticket, when its kinds are read, then they are every source but a plan’s', () => {
    expect(followUpKindSchema.options).toStrictEqual(['review', 'fix_build', 'resume']);
  });
});
