import type { ToolAccess } from './integrations.types';

// The integrations — the connectors the code integrates, each in one role — are the plug-ins' (ConnectorPlugin.integrations), provided under
// CONNECTOR_INTEGRATIONS. The tools are the ones its MCP server answers with, by access: an agent
// given read access to a role gets the read tools, one given write access both lists.

// What each access grants: writing a role also reads it.
export const ACCESS_GRANTS: Readonly<Record<ToolAccess, readonly ToolAccess[]>> = {
  read: ['read'],
  write: ['read', 'write'],
};
