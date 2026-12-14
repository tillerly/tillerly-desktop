import { z } from 'zod';
import { ROOT_PATH } from '@/lib/pages/paths/frame';

// Where a sign-in leads back to: the page the person was sent away from, carried in the router's
// state — never in the URL, which a server would log, and which may hold an invitation's token —,
// when it is a path of the dashboard (one '/', never '//', which names another site); the home
// otherwise.
const nextStateSchema = z.object({ next: z.string().regex(/^\/(?![/\\])/) });

// Where a sign-in leads back to: the state the router carries to the sign-in (`signInStateOf`), and
// the page read back from it (`nextPathOf`), a path of the dashboard or the home.
export interface SignInState {
  next: string;
}

export const signInStateOf = (next: string): SignInState => ({ next });

export const nextPathOf = (state: unknown): string => {
  const parsed = nextStateSchema.safeParse(state);
  return parsed.success ? parsed.data.next : ROOT_PATH;
};
