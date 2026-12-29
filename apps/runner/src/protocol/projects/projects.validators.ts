import { z } from 'zod';
import { slotSchema } from '../actors/actors.validators';
import { idSchema } from '../common/common.validators';
import {
  BASE_BRANCH_NAME,
  BASE_BRANCH_RULE,
  CLONE_URL,
  CLONE_URL_RULE,
  LISTED_NAME_MAX_CHARS,
  LISTED_PATH_MAX_CHARS,
  MAX_LISTED_REPOSITORIES,
  REMOTE_HTTP_USER,
  REMOTE_PASSWORD,
  REMOTE_URL_MAX_CHARS,
  SCAN_FAILURE_MAX_CHARS,
  SSH_KEY_PATH,
  SSH_KEY_PATH_MAX,
  SSH_KEY_PATH_RULE,
} from './projects.constants';
import { ticketKeySchema } from '../connectors/connectors.validators';
import { projectsSourceSchema } from '../settings/settings.validators';
import { ticketBranchSchema } from '../work/work.validators';

// The remote of a repository a Runner lists: with no credentials — the Runner reads git's
// answer through it before it sends, and the API reads what it is sent through it again —; none for
// one longer than a remote is.
export const listedRemoteUrlSchema = z
  .string()
  .max(REMOTE_URL_MAX_CHARS)
  .transform((url) => url.replace(REMOTE_HTTP_USER, '$1').replace(REMOTE_PASSWORD, '$1@'))
  .nullable()
  .catch(null);

const listedPathSchema = z.string().min(1).max(LISTED_PATH_MAX_CHARS);

// A repository the member's Runner found directly in their folder (D85): its folder's name
// and path, its remote, and the branch its work starts from as git names it there — none for one git
// would not take as a branch.
export const listedRepositorySchema = z.object({
  name: z.string().min(1).max(LISTED_NAME_MAX_CHARS),
  path: listedPathSchema,
  remoteUrl: listedRemoteUrlSchema,
  baseBranch: z.string().regex(BASE_BRANCH_NAME, BASE_BRANCH_RULE).nullable().catch(null),
});

// What the member's Runner answers when it lists their folder (D85): the folder it read,
// the repositories in it and which of the member's projects it looks at — their clone directly in that
// folder, both read as the disk names them —; or why it could not, in its words.
export const folderScanSchema = z.discriminatedUnion('outcome', [
  z.object({
    outcome: z.literal('listed'),
    root: listedPathSchema,
    repositories: z.array(listedRepositorySchema).max(MAX_LISTED_REPOSITORIES),
    inFolder: z.array(listedPathSchema).max(MAX_LISTED_REPOSITORIES),
  }),
  z.object({
    outcome: z.literal('failed'),
    message: z.string().min(1).max(SCAN_FAILURE_MAX_CHARS),
  }),
]);

// A project as a job names it: never its folder. Its clone URL, its base branch and the path of its
// account's SSH key reach git only when they are of CLONE_URL, BASE_BRANCH_NAME and SSH_KEY_PATH; any
// other is none — an API before the key's sends none —, so that a job is never refused for a field its
// checkout may not read — a member of the folder's, for one —, a Runner of the code host says why it
// cannot clone, and an SSH command is never built from a string nobody checked.
const checkoutProjectSchema = z.object({
  id: idSchema,
  name: z.string(),
  remoteUrl: z.string().nullable(),
  cloneUrl: z.string().regex(CLONE_URL, CLONE_URL_RULE).nullable().catch(null),
  baseBranch: z.string().regex(BASE_BRANCH_NAME, BASE_BRANCH_RULE).nullable().catch(null),
  sshKeyPath: z
    .string()
    .max(SSH_KEY_PATH_MAX)
    .regex(SSH_KEY_PATH, SSH_KEY_PATH_RULE)
    .nullable()
    .catch(null),
});

// A ticket of a resolver's session as its job carries it (D86): its key names the folder of its
// repository and its branch is pushed, so a key that is not one word and a branch git would not name
// never reach the Runner.
export const sessionTicketSchema = z.object({
  key: ticketKeySchema,
  branch: ticketBranchSchema,
});

// What a run works on, the kind of working area it needs and where its projects come from, as a job
// carries it to the Runner.
export const checkoutRequestSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('repository'),
    source: projectsSourceSchema,
    project: checkoutProjectSchema,
  }),
  // No ticket of it on its project's base branch (D136): the Runner never pushes there, whatever the
  // API sent.
  z
    .object({
      kind: z.literal('worktrees'),
      source: projectsSourceSchema,
      project: checkoutProjectSchema,
      slot: slotSchema,
      tickets: z.array(sessionTicketSchema),
    })
    .refine(
      ({ project, tickets }) => tickets.every(({ branch }) => branch !== project.baseBranch),
      {
        message: "A ticket's branch is never its project's base branch",
        path: ['tickets'],
      },
    ),
  z.object({
    kind: z.literal('plan'),
    source: projectsSourceSchema,
    // The name of the plan's working folder under <dataDir>/plans (D176).
    planId: idSchema,
    repositories: z.array(checkoutProjectSchema),
  }),
]);
