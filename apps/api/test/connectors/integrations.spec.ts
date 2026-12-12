import { INTEGRATIONS } from './catalogue-fixtures';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadApiPaths } from '../../src/config/api-paths';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';

// Proves `IntegrationsUtils`: the roles each connector fills (the built-in Jira and a Jira site
// Tickets, Atlassian Documentation, Datadog Logs, a custom server none), its tools by access —
// write reads too and never gets `executeWrite` —, no tool both read and write, every guide a
// file, and the tools the integrations give on one server (`toolsOnServer`, D155).
//
// Seen failing before the util existed.
const integrations = new IntegrationsUtils(INTEGRATIONS);

const JIRA_SITE = { key: 'jira-acme', tracker: 'jira' as const };
const ATLASSIAN = { key: 'atlassian', tracker: null };
const DATADOG = { key: 'datadog', tracker: null };
const CUSTOM = { key: 'sentry', tracker: null };

describe('IntegrationsUtils: the roles a connector fills, and its tools by access', () => {
  test.each([
    ['the built-in Jira connector', { key: 'jira', tracker: 'jira' as const }, ['tickets']],
    ['a Jira site a human added', JIRA_SITE, ['tickets']],
    ['Atlassian', ATLASSIAN, ['documentation']],
    ['Datadog', DATADOG, ['logs']],
    ['a custom MCP server', CUSTOM, []],
  ])('Given %s, when its roles are asked, then they are %j', (_, connector, roles) => {
    expect(integrations.rolesOf(connector)).toEqual(roles);
  });

  test('Given a site of Jira read for its tickets, when an agent may only read them, then it gets the read tools of the Atlassian MCP server and none that writes', () => {
    const tools = integrations.toolsOf({ connector: JIRA_SITE, role: 'tickets', access: 'read' });

    expect(tools?.agentConnectorKey).toBe('atlassian');
    expect(tools?.tools).toContain('searchJiraIssuesUsingJql');
    expect(tools?.tools).not.toContain('createJiraIssue');
    expect(tools?.tools).not.toContain('executeWrite');
  });

  test('Given tickets an agent may write, when its tools are asked, then it reads them too, and still gets no tool that writes the documentation', () => {
    const tools = integrations.toolsOf({ connector: JIRA_SITE, role: 'tickets', access: 'write' });

    expect(tools?.tools).toEqual(expect.arrayContaining(['getJiraIssue', 'createJiraIssue']));
    expect(tools?.tools).not.toContain('executeWrite');
    expect(tools?.tools).not.toContain('createConfluencePage');
  });

  test('Given a connector asked for a role it does not fill, when its tools are asked, then there are none', () => {
    expect(integrations.toolsOf({ connector: DATADOG, role: 'tickets', access: 'write' })).toBe(
      null,
    );
    expect(integrations.toolsOf({ connector: CUSTOM, role: 'logs', access: 'read' })).toBe(null);
  });

  test("Given every integration, when its lists are read, then no tool is both read and write, and its guide is a file of its provider's prompts", () => {
    for (const integration of INTEGRATIONS) {
      const both = integration.tools.read.filter((tool) => integration.tools.write.includes(tool));
      expect(both).toEqual([]);
      expect(integration.guide).toMatch(/^[a-z-]+\/prompts\/[a-z-]+\.md$/);
      expect(existsSync(join(loadApiPaths().providersDir, integration.guide))).toBe(true);
    }
  });
});

describe('IntegrationsUtils.toolsOnServer: what the code knows a server answers with (D155)', () => {
  test("Given the Atlassian server, which two integrations name, when its tools are asked, then they are both integrations' read and write tools, each once", () => {
    const tools = integrations.toolsOnServer('atlassian');

    expect(tools).toEqual(
      expect.arrayContaining(['getJiraIssue', 'createJiraIssue', 'getConfluencePage']),
    );
    expect(new Set(tools).size).toBe(tools.length);
  });

  test('Given a server no integration names, when its tools are asked, then there are none', () => {
    expect(integrations.toolsOnServer('sentry')).toEqual([]);
    expect(integrations.toolsOnServer('jira-acme')).toEqual([]);
  });
});
