import { describe, expect, test } from 'vitest';
import type { DestinationAllowance } from '../../src/egress/egress.interface';
import { EgressRulesUtils } from '../../src/egress/utils/egress-rules.utils';

// `EgressRulesUtils` (D133): what the Runner's proxy refuses — a code host's names and subdomains
// and the control plane by name, every host for a sandbox that reaches none; by address the
// loopback, the unspecified, an IPv4 mapped in IPv6 and the link-local, a private and a public
// address not —; and a Policy that lets its tests' database through (D153) lifting the loopback for
// that host and port only, never on the local API's port, never a link-local address.

const rules = new EgressRulesUtils();
const UNREACHABLE = ['bitbucket.org', '*.bitbucket.org', 'tillerly.acme.test'];

// A session whose member's Policy lets no destination through.
const NOTHING_ALLOWED: DestinationAllowance = {
  host: 'localhost',
  port: 5432,
  allowed: [],
  closedPorts: [4100],
};

// The same session asking for a host and a port, its Policy letting the database of its tests through.
const askingFor = (host: string, port: number): DestinationAllowance => ({
  host,
  port,
  allowed: [
    { host: 'localhost', port: 5432 },
    { host: '*.internal.acme.test', port: 8080 },
    { host: 'localhost', port: 4100 },
  ],
  closedPorts: [4100],
});

describe('EgressRulesUtils: what the Runner’s proxy refuses (D133)', () => {
  test.each([
    ['bitbucket.org', 'unreachable_host'],
    ['api.bitbucket.org', 'unreachable_host'],
    ['tillerly.acme.test', 'unreachable_host'],
    ['notbitbucket.org', null],
    ['registry.npmjs.org', null],
  ])('Given the host %s, when its name is checked, then the refusal is %s', (host, refusal) => {
    expect(rules.refusalOfHost({ host, unreachableHosts: UNREACHABLE })).toBe(refusal);
  });

  test('Given a sandbox that reaches no host, when any name is checked, then it is refused', () => {
    expect(rules.refusalOfHost({ host: 'pypi.org', unreachableHosts: ['*'] })).toBe(
      'unreachable_host',
    );
  });

  test.each([
    ['127.0.0.1', 4, 'loopback'],
    ['127.8.9.10', 4, 'loopback'],
    ['0.0.0.0', 4, 'loopback'],
    ['::1', 6, 'loopback'],
    ['::', 6, 'loopback'],
    ['::ffff:127.0.0.1', 6, 'loopback'],
    ['169.254.169.254', 4, 'link_local'],
    ['fe80::1', 6, 'link_local'],
    ['10.0.0.12', 4, null],
    ['192.168.1.20', 4, null],
    ['104.16.0.35', 4, null],
    ['2606:4700::6810:84e5', 6, null],
  ])(
    'Given the address %s (IPv%i), when it is checked, then the refusal is %s',
    (address, family, refusal) => {
      expect(rules.refusalOfAddress({ address, family }, NOTHING_ALLOWED)).toBe(refusal);
    },
  );

  test.each([
    ['localhost', 5432, '127.0.0.1', 4, null],
    ['localhost', 5432, '::1', 6, null],
    ['localhost', 5433, '127.0.0.1', 4, 'loopback'],
    ['db.internal.acme.test', 8080, '127.0.0.1', 4, null],
    ['localhost', 4100, '127.0.0.1', 4, 'loopback'],
    ['db.internal.acme.test', 8080, '169.254.169.254', 4, 'link_local'],
  ])(
    'Given a Policy that lets the database of its tests through (D153), when %s:%i resolving to %s (IPv%i) is checked, then the refusal is %s: the loopback is lifted for its host and port, never on the local API’s port, never a link-local address',
    (host, port, address, family, refusal) => {
      expect(rules.refusalOfAddress({ address, family }, askingFor(host, port))).toBe(refusal);
    },
  );

  // The network's closure (D202): a registry of the list on 443, a name below one of its `*.`, a
  // destination of the Policy on its port, and what is none of them.
  test.each([
    ['registry.npmjs.org', 443, null],
    ['objects.githubusercontent.com', 443, null],
    ['githubusercontent.com', 443, 'not_allowed'],
    ['registry.npmjs.org', 80, 'not_allowed'],
    ['nexus.internal.acme.test', 8080, null],
    ['nexus.internal.acme.test', 443, 'not_allowed'],
    ['github.com', 443, 'not_allowed'],
    ['203.0.113.7', 443, 'not_allowed'],
    ['elsewhere.test', 443, 'not_allowed'],
  ] as const)('Given %s:%d, when the closure checks it, then it is %s', (host, port, refusal) => {
    const { allowed } = askingFor(host, port);

    expect(rules.refusalOfReach({ host, port, allowed })).toBe(refusal);
  });
});
