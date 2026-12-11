import { z } from 'zod';
import { MAX_RESOLVERS } from './actors.constants';

// A slot of an actor — one of the tickets a member's resolvers work at once —, 1 to MAX_RESOLVERS:
// one rule for a body the human sends, a job the Runner takes and a query of the dashboard.
export const slotSchema = z.number().int().min(1).max(MAX_RESOLVERS);

// The same, read from a query string or a path.
export const slotQuerySchema = z.coerce.number().int().min(1).max(MAX_RESOLVERS);
