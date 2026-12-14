import type { ComponentType } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import type { RepositoryOffer } from '../repositories';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The page the note sends the member to: Settings › Projects, where a repository is enabled.
// Made when the note renders, in the tenant shown: a link made at the module's load has no tenant.
const markup = () => ({
  projects: <Link to={inShownTenant(PROJECTS_PATH)} className={linkClassName} />,
});

interface NoteProps {
  // What the repository's checkbox is described by.
  id: string;
}

const NoNote = () => null;

const NotPresentNote = ({ id }: NoteProps) => {
  const { t } = useTranslation('plans');
  return (
    <FieldDescription id={id} className="text-xs">
      {t('repositoryNote.notPresent')}
    </FieldDescription>
  );
};

const NotEnabledNote = ({ id }: NoteProps) => {
  const { t } = useTranslation('plans');
  return (
    <FieldDescription id={id} className="text-xs">
      <Trans t={t} i18nKey="repositoryNote.notEnabled" components={markup()} />
    </FieldDescription>
  );
};

const NOTE: Record<RepositoryOffer, ComponentType<NoteProps>> = {
  offered: NoNote,
  notPresent: NotPresentNote,
  notEnabled: NotEnabledNote,
};

// Under a repository's name, why a plan's list cannot take it as it is: gone from the folder, or not
// enabled yet.
export const RepositoryNote = ({ id, offer }: NoteProps & { offer: RepositoryOffer }) => {
  const Note = NOTE[offer];
  return <Note id={id} />;
};
