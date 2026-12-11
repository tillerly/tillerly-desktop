import { z } from 'zod';

// The part a connector plays for a project: where its tickets are, its documentation, its logs.
export const connectorRoleSchema = z.enum(['tickets', 'documentation', 'logs']);

// What an agent may do with the tools of a role: read, or read and write.
export const toolAccessSchema = z.enum(['read', 'write']);
