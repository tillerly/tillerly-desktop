// The git remote of an example's repository on its code host, which the Runner finds its clone by in
// the person's repositories folder.
export const REMOTE_URL_OF = (repository: string): string => `git@github.com:${repository}.git`;

// The prefix of the ids of the runs the dashboard queues (AcmeWorld.nextId).
export const RUN_ID_PREFIX = 'run';
