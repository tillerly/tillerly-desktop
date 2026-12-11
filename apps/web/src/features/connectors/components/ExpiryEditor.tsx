import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { Button } from '@tillerly/ui/atoms/button';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { dayInputOf, FIELD_ISSUES, parseExpiryChange } from '../form';
import { useSchemaForm } from '@/lib/form/use-schema-form';

interface ExpiryEditorProps {
  expiresAt: string | null;
  busy: boolean;
  onSave: (expiresAt: string | null) => void;
  onCancel: () => void;
}

// The expiry of a stored credential, changed alone: an empty day removes it.
export const ExpiryEditor = ({ expiresAt, busy, onSave, onCancel }: ExpiryEditorProps) => {
  const { t } = useTranslation(['connectors', UI_NAMESPACE]);
  const [day, setDay] = useState(dayInputOf(expiresAt));
  const {
    fieldsRef,
    invalid,
    submit: save,
  } = useSchemaForm<{ expiresAt: string | null }, HTMLDivElement>(
    () => parseExpiryChange(day),
    (body) => onSave(body.expiresAt),
  );

  return (
    <>
      <div ref={fieldsRef} className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          name="expiresAt"
          className="w-auto"
          aria-label={t('form.expiresOn')}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          aria-invalid={invalid.has('expiresAt')}
        />
        <BusyButton size="sm" busy={busy} onClick={save}>
          {t('summary.save')}
        </BusyButton>
        <Button size="sm" variant="outline" onClick={onCancel}>
          {t('ui:cancel')}
        </Button>
      </div>
      <InvalidField field="expiresAt" invalid={invalid} issues={FIELD_ISSUES} />
    </>
  );
};
