import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { SwapButton } from '@tillerly/ui/molecules/SwapButton';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { replaceActionOf } from '../credential-summary';
import type { CredentialSummary } from '@tillerly/contracts/credentials/credentials.types';

interface CredentialActionsProps {
  credential: CredentialSummary;
  busy: boolean;
  onReplace: () => void;
  // None: the credential has no expiry to change (the harness's API key).
  onChangeExpiry?: () => void;
  onRemove: () => void;
}

const ChangeExpiryButton = ({ onChangeExpiry }: { onChangeExpiry: (() => void) | undefined }) => {
  const { t } = useTranslation('credentials');
  if (onChangeExpiry === undefined) {
    return null;
  }
  return (
    <Button size="sm" variant="outline" onClick={onChangeExpiry}>
      {t('summary.changeExpiry')}
    </Button>
  );
};

// What the member can do with a stored credential. Removing it stops the agents that need it,
// so it asks first and names the credential.
export const CredentialActions = ({
  credential,
  busy,
  onReplace,
  onChangeExpiry,
  onRemove,
}: CredentialActionsProps) => {
  const { t } = useTranslation('credentials');
  const replace = replaceActionOf(credential);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* The control the form replaces: the focus comes back to it (SwapFocus, D230). */}
      <SwapButton size="sm" variant={replace.variant} onClick={onReplace}>
        {t(replace.label)}
      </SwapButton>
      <ChangeExpiryButton onChangeExpiry={onChangeExpiry} />
      <ConfirmButton
        size="sm"
        variant="destructive"
        busy={busy}
        title={t('summary.removeTitle', { label: credential.label })}
        description={t('summary.removeDescription')}
        confirmLabel={t('summary.removeConfirm')}
        destructive
        onConfirm={onRemove}
      >
        {t('summary.remove')}
      </ConfirmButton>
    </div>
  );
};
