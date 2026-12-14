import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { date } from '@tillerly/ui/lib/format/format';
import { Button } from '@tillerly/ui/atoms/button';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { Async } from '@tillerly/ui/organisms/Async';
import { madeFromOf, promptFactsOf, recentVersionsOf, versionDescriptionOf } from '../library';
import { promptPath } from '@/lib/pages/paths/prompts';
import { usePrompt, useRevision } from '../queries';
import { SECTION_HEADING } from '../styles';
import { ActivateButton } from './ActivateButton';
import { MigratedNotice } from './MigratedNotice';
import type {
  ActorPromptsView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Made from the Default instructions: the day their text was first seen. Made blank, or from another
// prompt's version, the contract says nothing more: no line.
const MadeFrom = ({ originRevision }: { originRevision: string | null }) => {
  const revision = useRevision(originRevision);
  if (revision.data === undefined) {
    return null;
  }
  return <p className="text-sm text-text-3">{madeFromOf(revision.data.firstSeenAt)}</p>;
};

// The version that runs: the green check, and the word for a screen reader.
const RunningMark = ({ running }: { running: boolean }) => {
  const { t } = useTranslation('prompts');
  if (!running) {
    return null;
  }
  return (
    <>
      <StatusGlyph state="done" />
      <span className="sr-only">{t('custom.active')}</span>
    </>
  );
};

// One version: its number, its description, its date; the one that runs checked.
const VersionRow = ({ version, running }: { version: PromptVersionSummary; running: boolean }) => {
  const { t } = useTranslation('prompts');
  return (
    <li className="flex items-baseline gap-2 border-b border-row-border py-2 text-sm last:border-b-0">
      <span className="flex w-4 shrink-0 justify-center self-center">
        <RunningMark running={running} />
      </span>
      <span className="font-medium">{t('activate.version', { number: version.number })}</span>
      <span className="min-w-0 flex-1 truncate text-text-2">{versionDescriptionOf(version)}</span>
      <span className="shrink-0 font-mono text-xs text-text-3">{date(version.createdAt)}</span>
    </li>
  );
};

interface PartProps {
  part: ActorPromptsView;
  prompt: PromptView;
}

// Its last five versions, newest first; none yet, said so.
const Versions = ({ part, prompt }: PartProps) => {
  const { t } = useTranslation('prompts');
  const recent = recentVersionsOf(prompt.versions);
  return (
    <section aria-labelledby="prompt-versions" className="flex flex-col gap-1">
      <h3 id="prompt-versions" className={SECTION_HEADING}>
        {t('detail.versions')}
      </h3>
      {recent.length === 0 && <p className="text-sm text-text-3">{t('detail.noVersions')}</p>}
      <ul className="flex flex-col">
        {recent.map((version) => (
          <VersionRow
            key={version.id}
            version={version}
            running={version.id === part.active?.versionId}
          />
        ))}
      </ul>
    </section>
  );
};

// Open in the Studio: the prompt's text, its draft and its versions.
const OpenInStudio = ({ prompt }: { prompt: PromptView }) => {
  const { t } = useTranslation('prompts');
  return (
    <Button variant="outline" asChild>
      <Link to={inShownTenant(promptPath(prompt.actorType, prompt.id))}>
        {t('menu.openStudio')}
      </Link>
    </Button>
  );
};

// An archived prompt, opened from a session that ran it: read-only, opened in the Studio read-only.
const Footer = ({ part, prompt }: PartProps) => {
  const { t } = useTranslation('prompts');
  if (prompt.archived) {
    return (
      <footer className="flex flex-col gap-2 border-t p-4">
        <Notice level="info" title={t('detail.archived')}>
          {t('detail.archivedDescription')}
        </Notice>
        <OpenInStudio prompt={prompt} />
      </footer>
    );
  }
  return (
    <footer className="flex flex-col gap-2 border-t p-4">
      <OpenInStudio prompt={prompt} />
      <ActivateButton part={part} prompt={prompt} />
    </footer>
  );
};

const PromptShown = ({ part, prompt }: PartProps) => {
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">{prompt.name}</h2>
          <MadeFrom originRevision={prompt.originRevision} />
        </div>
        <MigratedNotice fromFirstVersion={prompt.fromFirstVersion} />
        <Versions part={part} prompt={prompt} />
        <FactRows facts={promptFactsOf(prompt)} />
      </div>
      <Footer part={part} prompt={prompt} />
    </div>
  );
};

interface PromptDetailProps {
  part: ActorPromptsView;
  promptId: string;
}

// A Custom prompt chosen (07-PROMPTS.md, Detail): its name and what it was made from, the migrated
// notice, its versions, its facts, and Activate…; read from the API, so that an archived prompt a
// session ran still opens.
export const PromptDetail = ({ part, promptId }: PromptDetailProps) => {
  const prompt = usePrompt(promptId);
  return <Async query={prompt}>{(view) => <PromptShown part={part} prompt={view} />}</Async>;
};
