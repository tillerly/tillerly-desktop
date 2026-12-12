import { describe, expect, test } from 'vitest';
import { DAY_MS, MINUTE_MS } from '../../src/common/common.constants';
import { SignInMapper } from '../../src/sign-ins/sign-in.mapper';
import { BROWSER_SIGN_IN } from '../../src/sign-ins/sign-ins.constants';

// A sign-in's life as the database reads it (D115, D116, D175): its last use is its beginning, its
// kind and its machine written; a row read back; its end and its user's idle time — a person's
// browser 7 days, their desktop 30, a super admin's 30 minutes, no desktop sign-in for a super
// admin — and a minute are the bounds of live, ended and stale.
const mapper = new SignInMapper();
const AT = new Date('2026-10-28T10:00:00Z');
const ago = (ms: number) => new Date(AT.getTime() - ms);

describe('SignInMapper (D115, D175)', () => {
  test('Given a sign-in begun in a browser, when it is written, then its last use is its beginning, its kind browser and no machine named', () => {
    const expiresAt = new Date(AT.getTime() + 30 * DAY_MS);

    expect(
      mapper.toCreateData({
        userId: 'u',
        tokenHash: 'h',
        client: BROWSER_SIGN_IN,
        at: AT,
        expiresAt,
      }),
    ).toEqual({
      userId: 'u',
      tokenHash: 'h',
      kind: 'browser',
      deviceName: null,
      createdAt: AT,
      lastUsedAt: AT,
      expiresAt,
    });
  });

  test('Given a sign-in begun on Tillerly Desktop, when it is written, then its kind is desktop and its machine named', () => {
    expect(
      mapper.toCreateData({
        userId: 'u',
        tokenHash: 'h',
        client: { kind: 'desktop', deviceName: 'MacBook' },
        at: AT,
        expiresAt: AT,
      }),
    ).toMatchObject({ kind: 'desktop', deviceName: 'MacBook' });
  });

  test('Given a row, when it is read, then its id, its user and its last use are answered', () => {
    expect(mapper.toLive({ id: 's', userId: 'u', lastUsedAt: AT })).toEqual({
      id: 's',
      userId: 'u',
      lastUsedAt: AT,
    });
  });

  test("Given a moment, when a live browser's sign-in is asked for, then its end and its user's idle time — a person's 7 days, a super admin's 30 minutes — are the bounds", () => {
    expect(mapper.liveAt('browser', AT)).toEqual({
      kind: 'browser',
      expiresAt: { gt: AT },
      OR: [
        { user: { platformRole: null }, lastUsedAt: { gt: ago(7 * DAY_MS) } },
        { user: { platformRole: 'super_admin' }, lastUsedAt: { gt: ago(30 * MINUTE_MS) } },
      ],
    });
  });

  test("Given a moment, when a live desktop sign-in is asked for, then a person's 30 days unused are the bound, and no super admin has one", () => {
    expect(mapper.liveAt('desktop', AT)).toEqual({
      kind: 'desktop',
      expiresAt: { gt: AT },
      OR: [{ user: { platformRole: null }, lastUsedAt: { gt: ago(30 * DAY_MS) } }],
    });
  });

  test('Given a moment, when the ended and the stale sign-ins are asked for, then each kind and user has its idle time, and a minute is the bound of a stale one', () => {
    expect(mapper.endedAt(AT)).toEqual({
      OR: [
        { expiresAt: { lte: AT } },
        {
          kind: 'browser',
          user: { platformRole: null },
          lastUsedAt: { lte: ago(7 * DAY_MS) },
        },
        {
          kind: 'browser',
          user: { platformRole: 'super_admin' },
          lastUsedAt: { lte: ago(30 * MINUTE_MS) },
        },
        {
          kind: 'desktop',
          user: { platformRole: null },
          lastUsedAt: { lte: ago(30 * DAY_MS) },
        },
      ],
    });
    expect(mapper.staleAt(AT)).toEqual({
      lastUsedAt: { lt: new Date(AT.getTime() - MINUTE_MS) },
    });
  });
});
