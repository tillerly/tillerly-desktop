import type { z } from 'zod';
import type { releaseSchema } from './dashboard.validators';

// What an answer of the control plane says of the desktop sign-in: a token issued, the
// sign-in ended (401), the person signed out, or nothing.
export type SignInEvent = 'issued' | 'ended' | 'signed_out' | 'none';

// Who answers a request of the dashboard's scheme: the control plane (/api), the dashboard's own files
// — the bundle's, or Vite's in development —, or nobody, for another host of the scheme.
export type DashboardPart = 'api' | 'page' | 'elsewhere';

// What the release's build wrote beside the main process: the control plane it signs in to.
export type Release = z.infer<typeof releaseSchema>;
