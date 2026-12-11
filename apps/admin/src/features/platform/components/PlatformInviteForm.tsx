import type { CreatedInvitationView } from '@tillerly/contracts/invitations/invitations.types';
import type { PlatformInvitationBody } from '@tillerly/contracts/invitations/platform-invitations.types';
import { ORGANIZATION_ROLES } from '@tillerly/contracts/members/members.constants';
import type { PlatformPersonView } from '@tillerly/contracts/platform/platform.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ORGANIZATION_ROLE } from '@/features/members';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { optionOf } from '@/lib/form/form';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import {
  INVITATION_ISSUES,
  newPlatformInvitationOf,
  parsePlatformInvitation,
  platformInvitationValuesOf,
  type PlatformInvitationValues,
} from '../form';
import { useInviteIntoOrganization } from '../queries';

interface PlatformInviteFormProps {
  organizationId: string;
  people: readonly PlatformPersonView[];
  onCreated: (created: CreatedInvitationView) => void;
}

// A person invited into the organization by their email, as an admin or a member (D114). The
// contract's schema first, then the API, whose refusal (a member already, invited already) is said
// here.
export const PlatformInviteForm = ({
  organizationId,
  people,
  onCreated,
}: PlatformInviteFormProps) => {
  const { t } = useTranslation('platform');
  const { t: roleWord } = useTranslation('members');
  const invite = useInviteIntoOrganization();
  const [values, setValues] = useState(() => newPlatformInvitationOf(people));
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<PlatformInvitationBody, HTMLFormElement>(
    () => parsePlatformInvitation(values),
    (body) => invite.mutate({ organizationId, body }, { onSuccess: onCreated }),
  );

  const set = (change: Partial<PlatformInvitationValues>) =>
    setValues((current) => platformInvitationValuesOf(current, change));

  return (
    // noValidate: the contract's schema says what a field needs, in the feature's words.
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FieldGroup>
        <FormField label={t('invite.email')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="email"
                type="email"
                autoComplete="off"
                autoFocus
                value={values.email}
                onChange={(event) => set({ email: event.target.value })}
                aria-invalid={invalid.has('email')}
              />
              <InvalidField field="email" invalid={invalid} issues={INVITATION_ISSUES} />
            </>
          )}
        </FormField>
        <FormField label={t('invite.role')}>
          {(id) => (
            <NativeSelect
              id={id}
              name="organizationRole"
              className="w-full"
              value={values.organizationRole}
              onChange={(event) =>
                set({
                  organizationRole: optionOf(
                    ORGANIZATION_ROLES,
                    event.target.value,
                    values.organizationRole,
                  ),
                })
              }
            >
              {ORGANIZATION_ROLES.map((role) => (
                <NativeSelectOption key={role} value={role}>
                  {roleWord(ORGANIZATION_ROLE[role])}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      </FieldGroup>
      <ErrorNotice error={invite.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={invite.isPending}>
          {t('invite.submit')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};
