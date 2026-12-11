import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { HelmMark } from '@tillerly/ui/molecules/HelmMark';

// The product's mark in the control panel's header, as in the blocks of shadcn/ui: the logo, the
// product's name and a line under it, which says where the person is.
export const ProductMark = ({ subtitle }: { subtitle: string }) => {
  const { t } = useTranslation(UI_NAMESPACE);
  return (
    <>
      <div className="flex aspect-square size-8 items-center justify-center">
        <HelmMark />
      </div>
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{t('brand.product')}</span>
        <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
      </div>
    </>
  );
};
