import { z } from 'zod';
import { ROOT_PATH } from '@/lib/pages/paths';

// Where a sign-in leads back to: the panel's page the super admin was sent away from, carried in the
// router's state — never in the URL, which a server would log —, when it is a path (one '/', never
// '//', which names another site); the organizations otherwise.
const nextStateSchema = z.object({ next: z.string().regex(/^\/(?![/\\])/) });

// The page a sign-in leads back to, carried in the router's state: the panel's page asked, or the
// organizations.
export interface SignInState {
  next: string;
}

export const signInStateOf = (next: string): SignInState => ({ next });

export const nextPathOf = (state: unknown): string => {
  const parsed = nextStateSchema.safeParse(state);
  return parsed.success ? parsed.data.next : ROOT_PATH;
};
