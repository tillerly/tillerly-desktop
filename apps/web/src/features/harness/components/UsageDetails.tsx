import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';

// The rest of what the harness said about the usage: where it comes from, shown on demand.
export const UsageDetails = ({ details }: { details: string | null }) => {
  const { t } = useTranslation('harness');
  if (!details) {
    return null;
  }
  return (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button variant="link" size="xs" className="px-0 text-muted-foreground">
          {t('usage.details')}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
          {details}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
};
