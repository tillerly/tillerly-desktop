import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { credentialDetails, isTested } from '../credential-summary';
import { CredentialActions } from './CredentialActions';
import { ExpiryBadge } from './ExpiryBadge';
import { ExpiryEditor } from './ExpiryEditor';
import { HealthBadge } from './HealthBadge';
import type { CredentialSummary } from '@tillerly/contracts/credentials/credentials.types';

interface CredentialSummaryViewProps {
  credential: CredentialSummary;
  onReplace: () => void;
  onRemove: () => void;
  // None: the credential has no expiry to change (the harness's API key).
  onChangeExpiry?: (expiresAt: string | null) => void;
  busy: boolean;
  // The refusals of the expiry change and of the removal, each said under the controls.
  expiryError?: Error | null;
  removeError?: Error | null;
}

interface CredentialControlsProps {
  credential: CredentialSummary;
  busy: boolean;
  onReplace: () => void;
  onRemove: () => void;
  onChangeExpiry?: (expiresAt: string | null) => void;
}

// The actions of the credential, or the expiry being changed in their place.
const CredentialControls = ({
  credential,
  busy,
  onReplace,
  onRemove,
  onChangeExpiry,
}: CredentialControlsProps) => {
  const [editingExpiry, setEditingExpiry] = useState(false);
  if (editingExpiry) {
    const save = (expiresAt: string | null) => {
      onChangeExpiry?.(expiresAt);
      setEditingExpiry(false);
    };
    return (
      <ExpiryEditor
        expiresAt={credential.expiresAt}
        busy={busy}
        onSave={save}
        onCancel={() => setEditingExpiry(false)}
      />
    );
  }
  return (
    <CredentialActions
      credential={credential}
      busy={busy}
      onReplace={onReplace}
      onChangeExpiry={onChangeExpiry && (() => setEditingExpiry(true))}
      onRemove={onRemove}
    />
  );
};

// A stored credential: never its secret, only what identifies it and when it expires.
export const CredentialSummaryView = ({
  credential,
  onReplace,
  onRemove,
  onChangeExpiry,
  busy,
  expiryError,
  removeError,
}: CredentialSummaryViewProps) => {
  const { t } = useTranslation('credentials');
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{credential.label}</span>
        {credential.username && (
          <span className="text-muted-foreground">{credential.username}</span>
        )}
        <span className="font-mono text-xs text-muted-foreground">{credential.hint}</span>
        <ExpiryBadge state={credential.expiry.state} daysLeft={credential.expiry.daysLeft} />
        {isTested(credential.status) && (
          <HealthBadge status={credential.status} okLabel={t('summary.works')} />
        )}
      </div>
      <div className="text-xs text-muted-foreground">
        {credentialDetails(credential, onChangeExpiry !== undefined)}
      </div>
      <CredentialControls
        credential={credential}
        busy={busy}
        onReplace={onReplace}
        onRemove={onRemove}
        onChangeExpiry={onChangeExpiry}
      />
      <ErrorNotice error={expiryError} />
      <ErrorNotice error={removeError} />
    </div>
  );
};
