import { useOutletContext } from 'react-router';
import type { Access } from '@/features/members';

// What the person reaches (D51), read once by the shell and handed to the pages under it through
// the outlet: none of them asks again, and none renders before it is known.
export const useShellAccess = (): Access => useOutletContext<Access>();
