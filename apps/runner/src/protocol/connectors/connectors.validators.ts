import { z } from 'zod';

// The key of a ticket, whichever tracker holds it: ACME-1234 on Jira, org/repo#12 on GitHub. Its
// format is the tracker's: here, one word.
export const ticketKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^\S+$/, 'a ticket key such as ACME-1234');
