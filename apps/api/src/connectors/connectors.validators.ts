import { z } from 'zod';
import { RUNNER_SERVER, WORKFLOW_SERVER } from '@tillerly/runner/protocol/runs/runs.constants';

import { ticketTrackerSchema } from './trackers/trackers.validators';
import { connectorRoleSchema } from './integrations/integrations.validators';
import { healthStatusSchema } from '../common/common.validators';
import { credentialSummarySchema } from '../credentials/credentials.validators';

export const connectorKindSchema = z.enum(['mcp', 'api']);

export const connectorAuthModeSchema = z.enum(['harness', 'credential']);

export const authSchemeSchema = z.enum(['basic', 'bearer', 'key_pair']);

// Where Settings › Connectors lists a connector:
// the catalogue's row says it of a built-in one, a site of a tracker is Tickets', any other is Other.
export const connectorGroupSchema = z.enum([
  'tickets',
  'code_host',
  'ci',
  'logs',
  'documentation',
  'other',
]);

// The key of a connector: what the actors choose it by, and what {key} names in a permission rule —
// never the name of a server of Tillerly's own a session is given beside it (the workflow's, the
// Runner's), which would hide it.
const connectorKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,30}$/, 'lowercase letters, digits and dashes')
  .refine(
    (key) => key !== WORKFLOW_SERVER && key !== RUNNER_SERVER,
    "the name of one of Tillerly's own servers",
  );

// The hosts an http:// address of a connector may name: this machine's own, where the credential sent
// with it crosses no network. `URL` writes an IPv6 host in brackets.
const LOOPBACK_HOST = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$/;

// The address of a connector — an MCP server's, a tracker's Site URL, an API URL —: an https URL, or
// an http one on this machine, never another scheme a page would make a link of (javascript:, data:,
// file:). Its credential is sent to it: never unencrypted over a network.
export const connectorUrlSchema = z.url({ protocol: /^https?$/ }).refine(
  // A string that is no URL is refused by the check above: zod runs this one too.
  (url) => {
    const parsed = URL.parse(url);
    return parsed === null || parsed.protocol === 'https:' || LOOPBACK_HOST.test(parsed.hostname);
  },
  'https, or http on this machine only',
);

export const createConnectorBodySchema = z.object({
  key: connectorKeySchema,
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300).default(''),
  url: connectorUrlSchema,
  authScheme: authSchemeSchema,
  // A site of a ticket tracker: the projects whose tracker URL is this URL are read with its
  // credential. Without it, an MCP server.
  tracker: ticketTrackerSchema.optional(),
});

export const updateConnectorBodySchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  description: z.string().trim().max(300).optional(),
  url: connectorUrlSchema.nullable().optional(),
  authMode: connectorAuthModeSchema.optional(),
  authScheme: authSchemeSchema.optional(),
  harnessServerName: z.string().trim().max(100).nullable().optional(),
});

// What the dashboard says of a built-in connector, named by its plug-in's catalogue row: the key of
// the help on how to create its stored credential, and on how to authorize it in the harness, and the
// key of its API URL's words: the example in that field where the card edits it (the CI provider's
// names its organization), the service it is where the card shows it read-only (a code host's). null for each it has none of. The keys are strings of the catalogue:
// the words are the dashboard's bundle's (connectors:help.credential.<key>, help.harness.<key>,
// help.apiUrl.<key>), and a key its bundle lacks shows no help. For a tracker's site, ticketsKey names
// what a project's form calls the project its tickets are read in (workspace:configure.ticketsKey.<key>):
// null is a project key.
export const connectorGuidanceSchema = z.object({
  credentialHelp: z.string().nullable(),
  harnessHelp: z.string().nullable(),
  apiUrlExample: z.string().nullable(),
  ticketsKey: z.string().nullable(),
});

export const connectorViewSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  description: z.string(),
  kind: connectorKindSchema,
  authMode: connectorAuthModeSchema,
  authScheme: authSchemeSchema,
  url: z.string().nullable(),
  harnessServerName: z.string().nullable(),
  // A site of a ticket tracker: the projects that choose it for their Tickets are read with it.
  tracker: ticketTrackerSchema.nullable(),
  // The roles of a project it can fill, as the code integrates it: none for a custom server.
  roles: z.array(connectorRoleSchema),
  // For a site of a tracker, the site its tickets are on and linked to: its URL, the built-in
  // one's too. null otherwise, or when none is set.
  siteUrl: z.string().nullable(),
  builtIn: z.boolean(),
  status: healthStatusSchema,
  statusMessage: z.string().nullable(),
  checkedAt: z.string().nullable(),
  serverName: z.string().nullable(),
  credential: credentialSummarySchema.nullable(),
  // The projects that use it, in any role: it cannot be deleted while one does.
  usedBy: z.array(z.string()),
  // What the dashboard says of it, as its plug-in names it: none for a connector a human adds.
  guidance: connectorGuidanceSchema,
  // Where the dashboard lists it: its plug-in's group, else Tickets for a site of a tracker,
  // Other for any other a human added.
  group: connectorGroupSchema,
});

// The list GET /api/connectors answers.
export const connectorViewsSchema = z.array(connectorViewSchema);
