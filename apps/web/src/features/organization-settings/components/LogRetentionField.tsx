import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusySelect } from '@tillerly/ui/molecules/BusySelect';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import {
  type ConfirmWords,
  PendingConfirmDialog,
} from '@tillerly/ui/molecules/PendingConfirmDialog';
import { useUpdateOrganizationSettings } from '../queries';
import { retentionBody, retentionChoicesOf, retentionLoweringOf } from '../retention';

// An organization admin's log retention (D119): saved when chosen, and asked first when shorter.
export const LogRetentionField = ({ days }: { days: number }) => {
  const { t } = useTranslation('organizationSettings');
  const update = useUpdateOrganizationSettings();
  const [lowering, setLowering] = useState<number | null>(null);

  const send = (next: number) => update.mutate(retentionBody(next));
  const choose = (next: number) => {
    const shorter = retentionLoweringOf(days, next);
    if (shorter === null) {
      send(next);
      return;
    }
    setLowering(shorter);
  };
  const wordsOf = (kept: number): ConfirmWords => ({
    title: t('retention.lower.title', { count: kept }),
    description: t('retention.lower.description', { count: kept }),
    confirmLabel: t('retention.lower.confirm', { count: kept }),
  });

  return (
    <>
      <FormField label={t('retention.label')}>
        {(id) => (
          // The field stretches its children to the row: the box keeps the select its own width.
          <div>
            <BusySelect
              id={id}
              name="logRetentionDays"
              className="w-36"
              value={String(days)}
              busy={update.isPending}
              onChange={(event) => choose(Number(event.target.value))}
            >
              {retentionChoicesOf(days).map((choice) => (
                <NativeSelectOption key={choice} value={choice}>
                  {t('retention.days', { count: choice })}
                </NativeSelectOption>
              ))}
            </BusySelect>
          </div>
        )}
      </FormField>
      <ErrorNotice error={update.error} />
      <PendingConfirmDialog
        words={lowering === null ? null : wordsOf(lowering)}
        onConfirm={() => {
          send(lowering ?? days);
          setLowering(null);
        }}
        onCancel={() => setLowering(null)}
      />
    </>
  );
};
