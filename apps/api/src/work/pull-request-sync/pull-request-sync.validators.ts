import { z } from 'zod';

// What a ticket's pull request found on the code host does to it: opened (a pushed ticket's, now
// pr_open), followed (its head commit), closed (merged or declined), or ignored (a state the
// service does not know).
export const pullRequestOutcomeSchema = z.enum(['opened', 'followed', 'closed', 'ignored']);
