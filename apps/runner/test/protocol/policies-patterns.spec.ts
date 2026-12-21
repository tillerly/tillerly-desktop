import { describe, expect, test } from 'vitest';
import { POLICY_HOST, RESERVED_VARIABLE } from '../../src/protocol/policies/policies.constants';

// The two patterns of a member's Policy, alternative by alternative: RESERVED_VARIABLE, the
// variables a command secret never sets — each name whole, each prefix before a `_`, each proxy —,
// and POLICY_HOST, a destination's host — a name in lower case, `*.` first, or an IPv4 address.
//
// RESERVED_VARIABLE: what a command secret never sets (D153).
describe('RESERVED_VARIABLE: the variables a command secret never sets', () => {
  test.each([
    'PATH',
    'HOME',
    'SHELL',
    'USER',
    'LOGNAME',
    'TMPDIR',
    'PWD',
    'IFS',
    'ENV',
    'BASH_ENV',
    'PROMPT_COMMAND',
    'NODE_OPTIONS',
    'NODE_PATH',
    'PYTHONPATH',
    'PYTHONSTARTUP',
    'PERL5OPT',
    'RUBYOPT',
    'LD_PRELOAD',
    'LD_',
    'DYLD_INSERT_LIBRARIES',
    'GIT_SSH_COMMAND',
    'SSH_AUTH_SOCK',
    'TILLERLY_TOKEN_KEY',
    'NPM_CONFIG_REGISTRY',
    'NPM_CONFIG_',
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'ALL_PROXY',
    'NO_PROXY',
    'PERL5LIB',
    'RUBYLIB',
    'ZDOTDIR',
    'JAVA_TOOL_OPTIONS',
    '_JAVA_OPTIONS',
    'JDK_JAVA_OPTIONS',
    'SSL_CERT_FILE',
    'SSL_CERT_DIR',
    'NODE_EXTRA_CA_CERTS',
    'REQUESTS_CA_BUNDLE',
    'CURL_CA_BUNDLE',
  ])('Given %s, then it is reserved', (name) => {
    expect(RESERVED_VARIABLE.test(name)).toBe(true);
  });

  test.each([
    ['a name with more after it', 'PATHS'],
    ['a name with less', 'PAT'],
    ['a name inside another', 'MY_PATH'],
    ['a name in lower case', 'path'],
    ['a prefix with no `_`', 'GITHUB_TOKEN'],
    ['a prefix alone', 'SSH'],
    ['a prefix in lower case after it', 'LD_preload'],
    ['a proxy of another scheme', 'FTP_PROXY'],
    ['a proxy in lower case', 'http_proxy'],
    ['a proxy with more after it', 'HTTP_PROXY_URL'],
    ['a secret of its own', 'JIRA_TOKEN'],
    ['a certificate of another name', 'SSL_CERT'],
    ['a name and a line after it', 'PATH\nX'],
  ])('Given %s (%s), then it is not reserved', (_what, name) => {
    expect(RESERVED_VARIABLE.test(name)).toBe(false);
  });
});

// POLICY_HOST: the host of a destination rule.
describe("POLICY_HOST: a destination rule's host", () => {
  test.each([
    'a',
    'localhost',
    'db.internal',
    'api-1.acme.example',
    '*.acme.example',
    '*.a',
    'x1-y2.z3',
    '127.0.0.1',
    '999.1.22.333',
    '1.2.3',
  ])('Given %s, then it is a host', (host) => {
    expect(POLICY_HOST.test(host)).toBe(true);
  });

  test.each([
    ['empty', ''],
    ['a capital', 'Acme.example'],
    ['a hyphen first', '-acme.example'],
    ['a hyphen last', 'acme-.example'],
    ['an empty label', 'acme..example'],
    ['a dot last', 'acme.example.'],
    ['a star alone', '*'],
    ['a star inside', 'api.*.example'],
    ['a star with no dot', '*acme.example'],
    ['an underscore', 'bad_host'],
    ['a port', 'localhost:5432'],
    ['an address with a port', '127.0.0.1:80'],
    ['an IPv6 address', '::1'],
    ['a space', 'acme example'],
  ])('Given %s (%s), then it is refused', (_what, host) => {
    expect(POLICY_HOST.test(host)).toBe(false);
  });
});
