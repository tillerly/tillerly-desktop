import { useTranslation } from 'react-i18next';
import { ORGANIZATION_ROLE, type Role } from '@/features/members';
import { optionOf } from '@tillerly/ui/lib/form/form';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';

interface RoleSelectProps {
  id?: string;
  // What it chooses, for a screen reader, when no label points at it.
  label?: string;
  roles: readonly Role[];
  value: Role;
  disabled: boolean;
  onChoose: (role: Role) => void;
}

// A role, of the organization or of a team: the same two words in both (D50).
export const RoleSelect = ({ id, label, roles, value, disabled, onChoose }: RoleSelectProps) => {
  const { t } = useTranslation('members');
  return (
    <NativeSelect
      id={id}
      aria-label={label}
      className="w-full"
      value={value}
      disabled={disabled}
      onChange={(event) => onChoose(optionOf(roles, event.target.value, value))}
    >
      {roles.map((role) => (
        <NativeSelectOption key={role} value={role}>
          {t(ORGANIZATION_ROLE[role])}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
};
