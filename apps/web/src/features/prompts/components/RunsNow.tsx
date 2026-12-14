import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { actorNameOf, runsGlyphOf } from '../library';
import { promptPath } from '@/lib/pages/paths/prompts';
import { useBackToDefault } from '../queries';
import { SECTION_HEADING } from '../styles';
import type {
  ActiveVersionView,
  ActorPromptsView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface ActiveProps {
  part: ActorPromptsView;
  active: ActiveVersionView;
}

// The version that runs: Open, and the quiet Back to the default, asked first.
const ActiveVersion = ({ part, active }: ActiveProps) => {
  const { t } = useTranslation('prompts');
  const back = useBackToDefault();
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-center gap-2 text-sm font-medium">
        <StatusGlyph state={runsGlyphOf(active)} />
        {t('runsNow.version', { name: active.name, number: active.number })}
      </p>
      <div className="flex items-center gap-3 pl-4.25 text-sm">
        <Link
          to={inShownTenant(promptPath(part.actorType, active.promptId))}
          className={linkClassName}
        >
          {t('runsNow.open')}
        </Link>
        <ConfirmButton
          variant="link"
          size="sm"
          className="h-auto p-0 text-text-3"
          busy={back.isPending}
          title={t('backToDefault.title')}
          description={t('backToDefault.description', {
            actor: actorNameOf(part.actorType),
            name: active.name,
          })}
          confirmLabel={t('backToDefault.confirm')}
          onConfirm={() => back.mutate(part.actorType)}
        >
          {t('backToDefault.action')}
        </ConfirmButton>
      </div>
      <ErrorNotice error={back.error} />
    </div>
  );
};

const DefaultRuns = () => {
  const { t } = useTranslation('prompts');
  return (
    <p className="flex items-center gap-2 text-sm font-medium">
      <StatusGlyph state={runsGlyphOf(null)} />
      {t('runsNow.default')}
    </p>
  );
};

// What the actor's sessions run now, in words (07-PROMPTS.md, Runs now).
export const RunsNow = ({ part }: { part: ActorPromptsView }) => {
  const { t } = useTranslation('prompts');
  return (
    <section aria-labelledby="prompts-runs-now" className="flex flex-col gap-2">
      <h2 id="prompts-runs-now" className={SECTION_HEADING}>
        {t('runsNow.title')}
      </h2>
      <RunsNowOf part={part} />
    </section>
  );
};

const RunsNowOf = ({ part }: { part: ActorPromptsView }) => {
  if (part.active === null) {
    return <DefaultRuns />;
  }
  return <ActiveVersion part={part} active={part.active} />;
};
