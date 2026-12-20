import { BlockList } from 'node:net';
import { describe, expect, test } from 'vitest';
import type { DestinationAllowance } from '../../src/egress/egress.interface';
import { EgressRulesUtils } from '../../src/egress/utils/egress-rules.utils';

// `EgressRulesUtils` (D133): what the Runner's proxy refuses — a code host's names and subdomains
// and the control plane by name, every host for a sandbox that reaches none; by address the
// loopback, the unspecified, an IPv4 mapped in IPv6 and the link-local, a private and a public
// address not —; and a Policy that lets its tests' database through (D153) lifting the loopback for
// that host and port only, never on the local API's port, never a link-local address; a code host's
// published addresses, a cloud's metadata and the addresses of a session's names never reached refused
// whatever the name asked and whatever the Policy says, a registry on 443 passing them alone.

const rules = new EgressRulesUtils();
const UNREACHABLE = ['bitbucket.org', '*.bitbucket.org', 'tillerly.acme.test'];

// A session whose member's Policy lets no destination through.
const NOTHING_ALLOWED: DestinationAllowance = {
  host: 'localhost',
  port: 5432,
  allowed: [],
  closedPorts: [4100],
  unreachable: new BlockList(),
};

// What a session's names never reached resolved to when its proxy opened: a self-hosted code host's.
const SESSION_UNREACHABLE = rules.unreachableListOf([
  { address: '203.0.113.40', family: 4 },
  { address: '2001:db8::40', family: 6 },
]);

// The same session asking for a host and a port, its Policy letting the database of its tests through.
const askingFor = (host: string, port: number): DestinationAllowance => ({
  host,
  port,
  allowed: [
    { host: 'localhost', port: 5432 },
    { host: '*.internal.acme.test', port: 8080 },
    { host: 'localhost', port: 4100 },
    { host: 'fronted.test', port: 443 },
  ],
  closedPorts: [4100],
  unreachable: SESSION_UNREACHABLE,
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

  test.each([
    ['github.com’s API by its address', 'elsewhere.test', 443, '140.82.121.5', 4],
    ['github.com mapped in IPv6', 'elsewhere.test', 443, '::ffff:140.82.121.4', 6],
    ['GitHub in IPv6', 'elsewhere.test', 443, '2606:50c0:8000::154', 6],
    ['gitlab.com', 'elsewhere.test', 443, '172.65.251.78', 4],
    ['a name of the Policy fronting a code host', 'fronted.test', 443, '140.82.121.6', 4],
    ['Alibaba’s metadata', 'elsewhere.test', 80, '100.100.100.200', 4],
    ['Amazon’s metadata in IPv6', 'elsewhere.test', 80, 'fd00:ec2::254', 6],
    ['a registry off its port', 'ghcr.io', 80, '140.82.121.34', 4],
    [
      'an address a session’s name never reached resolved to',
      'fronted.test',
      443,
      '203.0.113.40',
      4,
    ],
    ['the same in IPv6', 'fronted.test', 443, '2001:db8::40', 6],
  ])(
    'Given %s (%s:%i resolving to %s, IPv%i), when it is checked, then it is refused as a host never reached, whatever the Policy says',
    (_what, host, port, address, family) => {
      expect(rules.refusalOfAddress({ address, family }, askingFor(host, port))).toBe(
        'unreachable_host',
      );
    },
  );

  test.each([
    ['ghcr.io', '140.82.121.34'],
    ['codeload.github.com', '140.82.121.10'],
    ['objects.githubusercontent.com', '185.199.108.133'],
    ['registry.npmjs.org', '203.0.113.40'],
  ])(
    'Given the registry %s on 443 at %s, an address a code host shares, when it is checked, then it passes: its tunnel’s server name is read',
    (host, address) => {
      expect(rules.refusalOfAddress({ address, family: 4 }, askingFor(host, 443))).toBeNull();
    },
  );

  test('Given a registry whose name resolves to the loopback, when it is checked, then the loopback is refused all the same', () => {
    expect(
      rules.refusalOfAddress({ address: '127.0.0.1', family: 4 }, askingFor('ghcr.io', 443)),
    ).toBe('loopback');
  });
});
