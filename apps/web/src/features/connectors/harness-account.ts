import { useTranslation } from 'react-i18next';
import { useHarnessInUse } from '@/features/harness';

// The account a connector is authorized in, for "Authorized in {{account}}" and "Server name in
// {{account}}": the one of the harness the member's agents run on, as its plug-in names it (D105), or
// the harness's own word while it is not read.
export const useHarnessAccount = (): string => {
  const { t } = useTranslation('connectors');
  return useHarnessInUse()?.guidance.account ?? t('authMode.harnessAccount');
};
