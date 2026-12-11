import type { ChangePasswordBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { http } from '@/lib/http/client';

// A super admin's own password, changed from the header's menu.
export const changePassword = (body: ChangePasswordBody) => http.post<void>('/me/password', body);
