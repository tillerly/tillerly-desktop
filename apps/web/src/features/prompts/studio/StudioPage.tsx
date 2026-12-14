import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Loading } from '@tillerly/ui/molecules/Loading';
import { Page } from '@tillerly/ui/templates/Page';
import { actorNameOf, actorPromptsOf } from '../library';
import { promptsActorPath } from '@/lib/pages/paths/prompts';
import { useLibrary, usePrompt } from '../queries';
import { Studio } from './components/Studio';
import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface StudioPageProps {
  actor: ActorType;
  promptId: string;
}

// The prompt could not be read: the draft is safe, the member tries again or goes back (07-PROMPTS.md,
// The Studio's states). Another member's prompt is a 404, said the same way.
const StudioError = ({
  actor,
  error,
  onRetry,
}: {
  actor: ActorType;
  error: unknown;
  onRetry: () => void;
}) => {
  const { t } = useTranslation('prompts');
  return (
    <Page title={actorNameOf(actor)}>
      <p className="text-sm text-text-2">{t('studio.error.description')}</p>
      <ErrorNotice error={error} />
      <div className="flex gap-2">
        <Button onClick={onRetry}>{t('studio.error.retry')}</Button>
        <Button variant="outline" asChild>
          <Link to={inShownTenant(promptsActorPath(actor))}>{t('studio.error.back')}</Link>
        </Button>
      </div>
    </Page>
  );
};

// The Prompt Studio's route (/prompts/:actor/:promptId): the prompt and the library it is part of
// — its actor's placeholders, active version, Default prompt and Policy note —, read before the
// Studio opens on them. The Studio reads the prompt once: its text is the editor's from then on.
export const StudioPage = ({ actor, promptId }: StudioPageProps) => {
  const prompt = usePrompt(promptId);
  const library = useLibrary();
  const failed = prompt.isLoadingError || library.isLoadingError;
  if (failed) {
    return (
      <StudioError
        actor={actor}
        error={prompt.error ?? library.error}
        onRetry={() => {
          void prompt.refetch();
          void library.refetch();
        }}
      />
    );
  }
  const part = actorPromptsOf(library.data, prompt.data?.actorType ?? actor);
  if (prompt.data === undefined || part === null) {
    return (
      <Page title={actorNameOf(actor)}>
        <Loading />
      </Page>
    );
  }
  return <Studio key={prompt.data.id} prompt={prompt.data} part={part} reread={prompt.refetch} />;
};
