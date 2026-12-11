import type { z } from 'zod';
import type { ProjectsSource } from '../settings/settings.types';
import type { CheckoutRequests } from './projects.interface';
import type { folderScanSchema, listedRepositorySchema } from './projects.validators';

export type FolderScan = z.infer<typeof folderScanSchema>;

// A folder its Runner listed, with what it found.
export type ListedFolder = Extract<FolderScan, { outcome: 'listed' }>;

export type CheckoutKind = keyof CheckoutRequests;

// What a run works on, the kind of working area it needs, and where its member's projects come from
// (D48): the folder's clones, or the Runner's own (D83). Plain data that names no path.
export type CheckoutRequestOf<K extends CheckoutKind> = {
  [P in K]: { kind: P; source: ProjectsSource } & CheckoutRequests[P];
}[K];

export type CheckoutRequest = CheckoutRequestOf<CheckoutKind>;

// One answer per kind of working area, the compiler proving the table total.
export type CheckoutTable<R> = { [K in CheckoutKind]: (request: CheckoutRequestOf<K>) => R };

export type ListedRepository = z.infer<typeof listedRepositorySchema>;
