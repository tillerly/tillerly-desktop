import { useState } from 'react';
import { ROLE_CHANGE_FROM, type Role } from '@/features/members';

// A role chosen in a select (D50): a promotion is sent at once, a demotion waits for the dialog's
// answer, as the person demoted may no longer undo it.
export interface RoleChoice {
  choose: (role: Role) => void;
  // Whether a demotion waits for its answer.
  asking: boolean;
  confirm: () => void;
  cancel: () => void;
}

export const useRoleChoice = (current: Role, onSend: (role: Role) => void): RoleChoice => {
  const [pending, setPending] = useState<Role | null>(null);
  const ways = { confirm: setPending, apply: onSend };
  return {
    choose: (role) => {
      if (role === current) {
        return;
      }
      ways[ROLE_CHANGE_FROM[current]](role);
    },
    asking: pending !== null,
    confirm: () => {
      onSend(pending ?? current);
      setPending(null);
    },
    cancel: () => setPending(null),
  };
};
