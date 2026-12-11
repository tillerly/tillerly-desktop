import type { MeView } from '@tillerly/contracts/members/members.types';
import { http } from '@/lib/http/client';

// Who is asking: a super admin, or anyone else signed in at this origin (D116).
export const getMe = () => http.get<MeView>('/me');
