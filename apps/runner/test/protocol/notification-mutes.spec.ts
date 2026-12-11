import { describe, expect, test } from 'vitest';
import {
  notificationMutesSchema,
  notificationSchema,
} from '../../src/protocol/notifications/notifications.validators';

// The member's mutes on the wire (D161): only the kinds a member mutes, each once; and a
// notification of an API before D161, with no count, read as one with none.
describe('The notification mutes and the summary on the wire (D161)', () => {
  test.each([['permission_request'], ['waiting'], ['nothing']])(
    'Given %s among the mutes, when the body is read, then it is refused: never muted',
    (kind) => {
      expect(notificationMutesSchema.safeParse({ muted: ['build_failed', kind] }).success).toBe(
        false,
      );
    },
  );

  test('Given a kind twice, when the body is read, then it is kept once, in its order', () => {
    expect(
      notificationMutesSchema.parse({
        muted: ['session_failed', 'build_failed', 'session_failed'],
      }),
    ).toEqual({ muted: ['session_failed', 'build_failed'] });
  });

  test('Given a notification with no count, when it is read, then its count is null; a count of 0 is refused', () => {
    const told = {
      kind: 'build_failed',
      ticketKey: 'ACME-1',
      title: null,
      link: 'http://127.0.0.1:5173/work',
    };

    expect(notificationSchema.parse(told).count).toBeNull();
    expect(
      notificationSchema.safeParse({
        kind: 'waiting',
        ticketKey: null,
        title: null,
        link: told.link,
        count: 0,
      }).success,
    ).toBe(false);
  });
});
