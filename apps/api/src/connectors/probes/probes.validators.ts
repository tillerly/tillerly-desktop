import { z } from 'zod';

// Why a connector's tools could not be read from its server (D155): its server is reached through
// the harness's own login (a claude.ai connector), it is no MCP server (a site of a tracker), it has no
// address, no usable credential, its server refused the credential, or did not answer.
export const connectorToolsMissSchema = z.enum([
  'harness_login',
  'not_mcp',
  'no_url',
  'no_credential',
  'credential_refused',
  'unreachable',
]);

// Where a connector's tools come from: its server, listed now, or the integration's list of the code,
// when the server could not be listed.
export const connectorToolsSourceSchema = z.enum(['server', 'integration']);
