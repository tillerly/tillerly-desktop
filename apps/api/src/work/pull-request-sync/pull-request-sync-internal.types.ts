import type { WalkedRepository } from './pull-request-sync-internal.interface';

// What the pull request watch does with one repository its walk read.
export type RepositoryVisit = (repository: WalkedRepository) => Promise<void>;
