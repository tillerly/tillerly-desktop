import { join } from 'node:path';

// Where the contracts of each published Tillerly Desktop are taken out of git: in the API's folder,
// so that they import the repository's zod, and outside `test/`, which the typecheck reads. Ignored by
// git and by Prettier. Taken out once by the run's setup (global-setup.ts), read by the workers
// (answers.ts).
export const PUBLISHED_FOLDER = join(__dirname, '..', '..', '.published-desktops');
