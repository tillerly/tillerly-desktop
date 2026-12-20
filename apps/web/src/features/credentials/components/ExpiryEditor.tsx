import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { Button } from '@tillerly/ui/atoms/button';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { CREDENTIAL_ISSUES, dayInputOf, earliestExpiryDay, parseExpiryChange } from '../form';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';

interface ExpiryEditorProps {
  expiresAt: string | null;
  busy: boolean;
  onSave: (expiresAt: string | null) => void;
  onCancel: () => void;
}

// The expiry of a stored credential, changed alone: an empty day removes it, a day the contract
// refuses is said under the row.
export const ExpiryEditor = ({ expiresAt, busy, onSave, onCancel }: ExpiryEditorProps) => {
  const { t } = useTranslation(['credentials', UI_NAMESPACE]);
  const [day, setDay] = useState(dayInputOf(expiresAt));
  const form = useSchemaForm(
    () => parseExpiryChange(day),
    (body) => onSave(body.expiresAt),
    CREDENTIAL_ISSUES,
  );

  return (
    <SchemaField form={form} name="expiresAt">
      {(control) => (
        <div ref={form.fieldsRef} className="flex flex-wrap items-center gap-2">
          <Input
            id={control.id}
            name={control.name}
            type="date"
            min={earliestExpiryDay()}
            className="w-auto"
            aria-label={t('form.expiresOn')}
            value={day}
            onChange={(event) => setDay(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
          <BusyButton size="sm" busy={busy} onClick={form.submit}>
            {t('summary.save')}
          </BusyButton>
          <Button size="sm" variant="outline" onClick={onCancel}>
            {t('ui:cancel')}
          </Button>
        </div>
      )}
    </SchemaField>
  );
};
