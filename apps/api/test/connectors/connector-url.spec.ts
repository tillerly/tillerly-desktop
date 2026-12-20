import { describe, expect, test } from 'vitest';
import { connectorUrlSchema } from '../../src/connectors/connectors.validators';

// A connector's address is where its credential is sent: https, or http on this machine alone, so that
// a token never crosses a network unencrypted.

describe('connectorUrlSchema', () => {
  test.each([
    ['an https address', 'https://api.buildkite.com/v2/organizations/acme'],
    ['an http address of localhost', 'http://localhost:8080/mcp'],
    ['an http address of 127.0.0.1', 'http://127.0.0.1:4194/github'],
    ['an http address of another loopback address', 'http://127.1.2.3/mcp'],
    ['an http address of IPv6’s loopback', 'http://[::1]:8080/mcp'],
  ])('Given %s, when it is parsed, then it is accepted', (_what, url) => {
    expect(connectorUrlSchema.safeParse(url).success).toBe(true);
  });

  test.each([
    ['an http address of another machine', 'http://jira.acme.internal'],
    ['an http address of a private network', 'http://192.168.0.9:8080'],
    ['an http address naming localhost inside another host', 'http://localhost.attacker.example'],
    ['an http address of a host beginning with 127', 'http://127.0.0.1.nip.io'],
    ['a javascript: address', 'javascript:alert(1)//'],
    ['a file: address', 'file:///etc/passwd'],
  ])('Given %s, when it is parsed, then it is refused', (_what, url) => {
    expect(connectorUrlSchema.safeParse(url).success).toBe(false);
  });
});
