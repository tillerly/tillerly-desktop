import type { CheckoutProject } from '../protocol/projects/projects.interface';

// Where a checkout finds a project on this machine: in the member's folder, or among the Runner's own
// clones.
export type ProjectPathOf = (project: CheckoutProject) => Promise<string>;

// What is at a path on the Runner's machine, a link itself when it is one (RealPathUtils).
export type PathKind = 'folder' | 'file' | 'other' | 'missing';
