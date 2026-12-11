import type { MemberRoleBody, MeView, MemberView } from '@tillerly/contracts/members/members.types';
import { http } from '@/lib/http/client';

export const getMe = () => http.get<MeView>('/me');

export const listMembers = () => http.get<MemberView[]>('/members');

export const setMemberRole = ({ id, body }: { id: string; body: MemberRoleBody }) =>
  http.patch<MemberView>(`/members/${id}/role`, body);
