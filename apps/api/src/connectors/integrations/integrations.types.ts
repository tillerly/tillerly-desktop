import type { z } from 'zod';
import type { connectorRoleSchema, toolAccessSchema } from './integrations.validators';

export type ConnectorRole = z.infer<typeof connectorRoleSchema>;

export type ToolAccess = z.infer<typeof toolAccessSchema>;

// What one agent may do in each role; a role it is not given, it never reaches.
export type RoleAccess = Readonly<Partial<Record<ConnectorRole, ToolAccess>>>;

// The tools of an integration in a role, by access: a write tool is never a read one.
export type ToolsByAccess = Readonly<Record<ToolAccess, readonly string[]>>;
