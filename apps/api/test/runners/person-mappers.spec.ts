import { describe, expect, test } from 'vitest';
import { IdentityRequestUtils } from '../../src/common/utils/identity-request.utils';
import { MemberMapper } from '../../src/members/member.mapper';
import { NotificationMapper } from '../../src/notifications/notification.mapper';
import { NotificationTitleUtils } from '../../src/notifications/utils/notification-title.utils';
import { RunnerMapper } from '../../src/runners/runner.mapper';
import type { AppConfig } from '../../src/config/config.interface';
import { TEST_EDGE_CONFIG } from '../common/test-config';

// What a person's Runner and its member read, shaped by their mappers (D175): Settings › Teams
// saying a member's Runner, a member's person, a notification of a tenant's work with its tenant
// and its link, and the Authorization and the Cookie a request presents to the identity.

const PAIRED_AT = new Date('2026-12-01T09:00:00.000Z');
const ACME = { id: 'tenant-acme', name: 'Acme' };

// What a person's Runner reads, shaped by its mappers (D175): a row in, the record or
// the wire out, every field written.
describe("The mappers of a person's Runner (D175)", () => {
  test("Given a member of a tenant and their person's Runner, when Settings › Teams reads it, then the Runner is said by the member", () => {
    expect(
      new RunnerMapper().toMemberRunners({
        id: 'member-ada',
        user: {
          runners: [
            {
              id: 'runner-1',
              userId: 'user-ada',
              name: 'MacBook',
              pairedAt: PAIRED_AT,
              lastSeenAt: null,
              version: '0.6.0',
              protocolVersion: 2,
            },
          ],
        },
      }),
    ).toEqual([
      {
        memberId: 'member-ada',
        runner: {
          id: 'runner-1',
          userId: 'user-ada',
          name: 'MacBook',
          pairedAt: PAIRED_AT,
          lastSeenAt: null,
          version: '0.6.0',
          protocolVersion: 2,
        },
      },
    ]);
    expect(new RunnerMapper().toMemberRunners({ id: 'member-bea', user: { runners: [] } })).toEqual(
      [],
    );
  });

  test('Given a member row, when its person is read, then the member and its user are answered', () => {
    expect(new MemberMapper().toMemberUser({ id: 'member-ada', userId: 'user-ada' })).toEqual({
      memberId: 'member-ada',
      userId: 'user-ada',
    });
  });

  test('Given a notification of a tenant’s work, when it is told, then every field is kept, its tenant named and its link in its tenant’s pages', () => {
    const mapper = new NotificationMapper(
      TEST_EDGE_CONFIG as unknown as AppConfig,
      new NotificationTitleUtils(),
    );

    expect(mapper.toldIn(mapper.ofWaiting(2), ACME)).toEqual({
      kind: 'waiting',
      ticketKey: null,
      title: null,
      link: `${TEST_EDGE_CONFIG.dashboardUrl}/t/${ACME.id}/work`,
      count: 2,
      tenant: ACME,
    });
  });

  test('Given a request, when the identity reads it, then its Authorization and its Cookie are what it presents (D175)', () => {
    expect(
      new IdentityRequestUtils().of({ authorization: 'Bearer abc', cookie: 'theme=dark' }),
    ).toEqual({ authorization: 'Bearer abc', cookie: 'theme=dark' });
    expect(new IdentityRequestUtils().of({})).toEqual({
      authorization: undefined,
      cookie: undefined,
    });
  });
});
