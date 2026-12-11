import type { SourceRefusals } from './projects-internal.interface';

// What the projects module reads alone, never the dashboard: the types of its internal interfaces
// (projects-internal.interface.ts), which carry a domain error and stay out of the contracts (D177).

// What a member does with their projects that their source decides.
export type SourceAct = keyof SourceRefusals;
