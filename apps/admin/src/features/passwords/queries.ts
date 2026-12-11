import { useMutation } from '@tanstack/react-query';
import { changePassword } from './api';

// A change of one's own password changes no read: the person stays who they are, here signed in.
export const useChangePassword = () => useMutation({ mutationFn: changePassword });
