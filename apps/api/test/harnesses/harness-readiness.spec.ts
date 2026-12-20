import { describe, expect, test } from 'vitest';
import type { CredentialRecord } from '../../src/credentials/credentials.interface';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import type {
  HarnessConfigurationRecord,
  HarnessRecord,
} from '../../src/harnesses/harnesses.interface';
import { HarnessReadinessUtils } from '../../src/harnesses/utils/harness-readiness.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// `HarnessReadinessUtils.healthOf`, whether a member's sessions can start, from their Runner's
// report: never checked is `unknown`; each thing to fix said in order — the CLI not found at the
// path set, the API key, what the Runner found, the default model —; a stored key ready; a tenant
// on the API key ready once the CLI starts though the person's account is not logged in; a CLI
// that does not start not ready.
const rules = new HarnessReadinessUtils(new CredentialExpiryUtils(new DateFormatUtils()));
const NOW = new Date('2026-10-10T12:00:00Z');

// A field of the report the case gives, else the ready report's: a null given is kept.
const fieldOf = <K extends keyof HarnessConfigurationRecord>(
  given: Partial<HarnessConfigurationRecord>,
  key: K,
  ready: HarnessConfigurationRecord[K],
): HarnessConfigurationRecord[K] =>
  Object.hasOwn(given, key) ? (given[key] as HarnessConfigurationRecord[K]) : ready;

// Claude Code as a member's Runner reported it ready, on the account login with a default model:
// the fields the readiness reads, each the case's or the ready report's.
const harnessOf = (
  configuration: Partial<HarnessConfigurationRecord> = {},
  credential: Partial<CredentialRecord> | null = null,
): HarnessRecord =>
  ({
    name: 'Claude Code',
    configuration: {
      binaryPath: fieldOf(configuration, 'binaryPath', null),
      resolvedBinaryPath: fieldOf(configuration, 'resolvedBinaryPath', '/opt/claude'),
      authMode: fieldOf(configuration, 'authMode', 'account'),
      defaultModelKey: fieldOf(configuration, 'defaultModelKey', 'claude-opus-5-5'),
      status: fieldOf(configuration, 'status', 'ok'),
      statusMessage: fieldOf(configuration, 'statusMessage', 'Ready: logged in as dev@example.com'),
      version: fieldOf(configuration, 'version', '2.1.280'),
      checkedAt: fieldOf(configuration, 'checkedAt', NOW),
    },
    credential: credential && { expiresAt: credential.expiresAt ?? null },
  }) as HarnessRecord;

const healthOf = (harness: HarnessRecord) => rules.healthOf({ harness, now: NOW });

describe("HarnessReadinessUtils.healthOf: whether a member's sessions can start, from their Runner's report", () => {
  test('Given a report of a CLI ready, when it is read, then it is ok with what the Runner found; never checked, it is unknown and says the Runner checks it', () => {
    expect(healthOf(harnessOf())).toStrictEqual({
      status: 'ok',
      message: 'Ready: logged in as dev@example.com',
    });
    expect(healthOf(harnessOf({ checkedAt: null, status: 'unknown' }))).toStrictEqual({
      status: 'unknown',
      message: 'Not checked yet: your machine checks it when it connects',
    });
  });

  test('Given each thing to fix, when it is read, then the first that does not hold is said: the CLI not found at the path set, the API key the API holds, what the Runner found, the default model', () => {
    const cases: [HarnessRecord, string][] = [
      [
        harnessOf({ resolvedBinaryPath: null, binaryPath: '/opt/missing', authMode: 'api_key' }),
        'Claude Code not found at /opt/missing: fix the path, or clear it to detect it',
      ],
      [
        harnessOf({ resolvedBinaryPath: null }),
        'Claude Code not found: install its CLI, or set its path',
      ],
      [harnessOf({ authMode: 'api_key' }), 'No API key: add one, or switch to the account login'],
      [
        harnessOf({ authMode: 'api_key', status: 'error' }, { expiresAt: new Date('2026-10-01') }),
        'The API key expired on 1 Oct 2026: renew it on the Harness page',
      ],
      [
        harnessOf({
          status: 'error',
          statusMessage: 'Claude Code is not logged in',
          defaultModelKey: null,
        }),
        'Claude Code is not logged in',
      ],
      [harnessOf({ defaultModelKey: null }), 'No default model: choose one on the Harness page'],
    ];

    expect(cases.map(([harness]) => healthOf(harness))).toStrictEqual(
      cases.map(([, message]) => ({ status: 'error', message })),
    );
  });

  test('Given the API key mode with a key stored that has not expired, when the Runner reported the CLI ready, then it is ok', () => {
    expect(healthOf(harnessOf({ authMode: 'api_key' }, {})).status).toBe('ok');
  });

  test("Given an API key stored and the person's check not ready — their account not logged in, one check serving every tenant —, when it is read, then a tenant on the API key is ready once the CLI starts, its version known, saying what the check found", () => {
    const notLoggedIn = {
      authMode: 'api_key' as const,
      status: 'error' as const,
      statusMessage: 'Claude Code is not logged in',
      version: '2.1.280',
    };

    expect(healthOf(harnessOf(notLoggedIn, {}))).toStrictEqual({
      status: 'ok',
      message: 'Claude Code is not logged in',
    });
    expect(
      healthOf(harnessOf({ authMode: 'account', status: 'error', version: '2.1.280' })),
    ).toMatchObject({
      status: 'error',
    });
  });

  test('Given an API key stored and a CLI that does not start — no version —, when it is read, then it is not ready, saying why', () => {
    expect(
      healthOf(
        harnessOf(
          {
            authMode: 'api_key',
            status: 'error',
            statusMessage: 'Claude Code at /opt/claude does not start',
            version: null,
          },
          {},
        ),
      ),
    ).toStrictEqual({ status: 'error', message: 'Claude Code at /opt/claude does not start' });
  });
});
