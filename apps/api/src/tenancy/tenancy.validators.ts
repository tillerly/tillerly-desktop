import { z } from 'zod';

// Whose a piece of work is, as a view shows it: the member, and their name. The
// dashboard compares the id with its own member (GET /api/me) to know whether it may act on it.
export const ownerViewSchema = z.object({
  id: z.string(),
  name: z.string(),
});
