import { useTranslation } from 'react-i18next';
import { ORGANIZATION_ROLE, type Role } from '@/features/members';
import { optionOf } from '@tillerly/ui/lib/form/form';
import { NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusySelect } from '@tillerly/ui/molecules/BusySelect';

interface RoleSelectProps {
  id?: string;
  // What it chooses, for a screen reader, when no label points at it.
  label?: string;
  roles: readonly Role[];
  value: Role;
  // Its role is being written: it keeps the focus (D230).
  busy: boolean;
  onChoose: (role: Role) => void;
}

// A role, of the organization or of a team: the same two words in both (D50).
export const RoleSelect = ({ id, label, roles, value, busy, onChoose }: RoleSelectProps) => {
  const { t } = useTranslation('members');
  return (
    <BusySelect
      id={id}
      aria-label={label}
      className="w-full"
      value={value}
      busy={busy}
      onChange={(event) => onChoose(optionOf(roles, event.target.value, value))}
    >
      {roles.map((role) => (
        <NativeSelectOption key={role} value={role}>
          {t(ORGANIZATION_ROLE[role])}
        </NativeSelectOption>
      ))}
    </BusySelect>
  );
};
