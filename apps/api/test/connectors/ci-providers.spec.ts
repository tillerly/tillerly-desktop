import { describe, expect, test } from 'vitest';
import type { CiProvider } from '../../src/connectors/ci/ci-provider.port';
import { CiProvidersService } from '../../src/connectors/ci/ci-providers.service';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { BUILDKITE_CONFIGURED, buildkite } from '../runs/ci-fixtures';

// The CI providers (CiProvidersService) over Buildkite and a provider with a vendor MCP server: the
// MCP servers a Fix the build session reads its red builds with — none for Buildkite, read over
// REST (D163) —, the connectors it waits for, and the files a resolver looks for checks in.

// A second CI provider, its MCP server and tools its own.
const other = {
  connectorKey: 'other-ci',
  mcp: { connectorKey: 'other-ci-mcp', tools: ['read_build'] },
  configFiles: ['other-ci.yml'],
  isConfigured: () => Promise.resolve(true),
} as unknown as CiProvider;

const OWNER: OwnerRef = { tenantId: 'org-1', memberId: 'member-1' };

const providers = new CiProvidersService([buildkite(), other]);

describe('CiProvidersService.mcpsOf: the vendor MCP servers a Fix the build session reads its red builds with', () => {
  test('Given builds of Buildkite, when their MCP servers are asked, then there is none: Buildkite reads its logs over REST, not through a vendor MCP server (D163)', () => {
    expect(providers.mcpsOf(['buildkite', 'buildkite'])).toEqual([]);
  });

  test('Given builds of two providers one of which reads its logs over REST, when their MCP servers are asked, then only the vendor-MCP one is there', () => {
    expect(providers.mcpsOf(['other-ci', 'buildkite']).map((mcp) => mcp.connectorKey)).toEqual([
      'other-ci-mcp',
    ]);
  });

  test.each([
    ['no build', []],
    ['builds of a provider no plug-in brings', ['gone-ci']],
  ])('Given %s, when their MCP servers are asked, then there is none', (_case, keys) => {
    expect(providers.mcpsOf(keys)).toEqual([]);
  });
});

describe('CiProvidersService.connectorsOf: the CI connectors a Fix the build session waits for (D163)', () => {
  test("Given builds of Buildkite, when their connectors are asked, then Buildkite's is the one, once — the session waits for it whether its logs come over REST or a vendor MCP server", () => {
    expect(providers.connectorsOf(['buildkite', 'buildkite'])).toEqual(['buildkite']);
  });

  test("Given builds of two providers, when their connectors are asked, then each provider's is there", () => {
    expect(providers.connectorsOf(['other-ci', 'buildkite'])).toEqual(['buildkite', 'other-ci']);
  });

  test.each([
    ['no build', []],
    ['builds of a provider no plug-in brings', ['gone-ci']],
  ])('Given %s, when their connectors are asked, then there is none', (_case, keys) => {
    expect(providers.connectorsOf(keys)).toEqual([]);
  });
});

describe('CiProvidersService.configFilesOf: the files a resolver looks for checks in, of the CIs its member builds with', () => {
  test("Given a member with a credential on Buildkite and on another CI, when their files are asked, then they are both providers'", async () => {
    const configured = new CiProvidersService([buildkite(() => BUILDKITE_CONFIGURED), other]);

    expect(await configured.configFilesOf(OWNER)).toEqual(['.buildkite/', 'other-ci.yml']);
  });

  test.each([
    ['no Buildkite connector', null],
    ['a Buildkite connector with no credential', { ...BUILDKITE_CONFIGURED, hasCredential: false }],
  ])(
    "Given a member with %s, when their CIs' files are asked, then Buildkite's are not among them",
    async (_case, presence) => {
      const unconfigured = new CiProvidersService([buildkite(() => presence), other]);

      expect(await unconfigured.configFilesOf(OWNER)).toEqual(['other-ci.yml']);
    },
  );
});
