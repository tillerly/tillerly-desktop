import type { MemberRoleBody, MeView, MemberView } from '@tillerly/contracts/members/members.types';
import { http } from '@/lib/http/client';

// One function per endpoint of the people, typed by the API's contract: who is asking (`GET /me`),
// the members of the organization, and a member's role.
export const getMe = () => http.get<MeView>('/me');

export const listMembers = () => http.get<MemberView[]>('/members');

export const setMemberRole = ({ id, body }: { id: string; body: MemberRoleBody }) =>
  http.patch<MemberView>(`/members/${id}/role`, body);
