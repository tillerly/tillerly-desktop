import { z } from 'zod';
import { BRANCH_NAME } from './work.constants';

// A ticket branch (D136): the branch a ticket's resolver works on and alone pushes — a new one, or an
// existing branch a human chose at Start —, named as git names a branch. Only the API writes it, and
// the Runner pushes it for the session its job names it to; a later session runs git with it and
// reads it in its instructions (a resumption, a Reassign), so nothing else is taken.
export const ticketBranchSchema = z
  .string()
  .trim()
  .max(200)
  .regex(BRANCH_NAME, 'A branch is named with letters, digits, _ and -, joined by / or .');
