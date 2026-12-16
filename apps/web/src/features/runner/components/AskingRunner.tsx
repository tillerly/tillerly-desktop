import { MonitorIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { relative } from '@tillerly/ui/lib/format/format';
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@tillerly/ui/atoms/item';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import type { AskingState } from '../pairing';
import type { PairingRequestView } from '@tillerly/contracts/runners/runners.types';

interface AskingRunnerProps {
  state: AskingState;
  pairing: PairingRequestView | undefined;
  error: Error | null;
}

// The Runner asking with the code typed, before Pair with this code (D77): by the name it gives itself
// and when it asked. Nothing while the code is not whole.
export const AskingRunner = (props: AskingRunnerProps) => ASKING_VIEW[props.state](props);

const Found = ({ pairing }: AskingRunnerProps) => {
  const { t } = useTranslation('runner');
  if (pairing === undefined) {
    return null;
  }
  return (
    <Item variant="outline" size="sm" className="max-w-md">
      <ItemMedia variant="icon">
        <MonitorIcon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{t('pairing.asking', { name: pairing.name })}</ItemTitle>
        <ItemDescription>
          {t('pairing.askedAt', { ago: relative(pairing.askedAt) })}
        </ItemDescription>
      </ItemContent>
    </Item>
  );
};

const NotAsking = () => {
  const { t } = useTranslation('runner');
  return <p className="text-sm text-muted-foreground">{t('pairing.notAsking')}</p>;
};

const ASKING_VIEW: Record<AskingState, (props: AskingRunnerProps) => ReactNode> = {
  incomplete: () => null,
  reading: () => <Skeleton className="h-14 w-full max-w-md" />,
  found: (props) => <Found {...props} />,
  notAsking: () => <NotAsking />,
  failed: ({ error }) => <ErrorNotice error={error} />,
};
