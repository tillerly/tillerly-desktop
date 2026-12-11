import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { HelmMark } from '@tillerly/ui/molecules/HelmMark';

interface AuthSplitProps {
  // The one h1 of the page.
  title: ReactNode;
  // What the page asks, under the title.
  description: ReactNode;
  children?: ReactNode;
}

// The product beside the form: its mark and name, the claim, and where the agents run; the theme
// inverted (`inverse`), black in the light theme and white in the dark. Under 760 px, a short band
// above the form.
const BrandPanel = () => {
  const { t } = useTranslation(UI_NAMESPACE);
  return (
    <div className="inverse flex flex-col gap-4 bg-background p-6 text-foreground split:justify-between split:p-12">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <HelmMark />
        {t('brand.product')}
      </div>
      <p className="text-lg leading-tight font-semibold tracking-tight split:text-5xl">
        <span className="text-muted-foreground">{t('brand.claimFirst')}</span>{' '}
        <span className="split:block">{t('brand.claimSecond')}</span>
      </p>
      <p className="hidden font-mono text-xs text-muted-foreground split:block">
        {t('brand.where')}
      </p>
    </div>
  );
};

// A page outside the frame, for a person the dashboard knows nothing of yet (design/dashboard
// 07-sign-in): the product on one half, the page's title, what it asks and its form on the other —
// one column under 760 px.
export const AuthSplit = ({ title, description, children }: AuthSplitProps) => (
  <main className="flex min-h-dvh flex-col bg-background split:grid split:grid-cols-2">
    <BrandPanel />
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="flex w-full max-w-90 flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <div className="text-sm text-muted-foreground">{description}</div>
        </div>
        {children}
      </div>
    </div>
  </main>
);
