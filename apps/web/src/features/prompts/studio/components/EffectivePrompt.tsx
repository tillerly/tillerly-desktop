import { INSTRUCTIONS_HEADING } from '@tillerly/contracts/custom-prompts/custom-prompts.constants';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { POLICIES_PATH } from '@/lib/pages/paths/policies';
import { Button } from '@tillerly/ui/atoms/button';
import { MarkdownPreview } from '@tillerly/ui/organisms/MarkdownPreview';
import { CoreInstructions } from '../../components/CoreInstructions';
import { actorNameOf } from '../../library';
import { PROMPT_TEXT, SECTION_HEADING } from '../../styles';
import { effectivePlaceholdersOf, policyNoteOf, type PlaceholderLine } from '../effective';
import { imageLabelOf } from '../studio';
import type { ActorPromptsView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface EffectivePromptProps {
  text: string;
  part: ActorPromptsView;
  onEdit: () => void;
}

// The third layer: what the member's Policy adds after the prompt, or that it adds nothing.
const PolicyNote = ({ part }: { part: ActorPromptsView }) => {
  const { t } = useTranslation('prompts');
  const actor = actorNameOf(part.actorType);
  const note = policyNoteOf(part);
  if (note === null) {
    return (
      <p className="text-sm text-text-2">
        {t('studio.effective.noPolicy', { actor })}{' '}
        <Link to={inShownTenant(POLICIES_PATH)} className="underline">
          {t('studio.effective.openPolicies')}
        </Link>
      </p>
    );
  }
  return <pre className={PROMPT_TEXT}>{note}</pre>;
};

// The placeholders the Effective prompt names, each with its meaning — or that its actor never fills
// it. Marked, never filled.
const Placeholders = ({ lines }: { lines: readonly PlaceholderLine[] }) => {
  const { t } = useTranslation('prompts');
  if (lines.length === 0) {
    return <p className="text-xs text-text-3">{t('studio.effective.noPlaceholders')}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {lines.map((line) => (
        <li key={line.name} className="flex flex-col text-xs" data-unknown={line.unknown}>
          <span className="font-mono">{`{{${line.name}}}`}</span>
          <span className="text-text-3">{line.meaning}</span>
        </li>
      ))}
    </ul>
  );
};

// Preview › Effective prompt (07-PROMPTS.md): what a session of the actor is told, built from the
// parts the API answers — the Core instructions, `## Instructions` and this text, the Policy note —,
// each labelled, its placeholders listed with their meaning, never filled.
export const EffectivePrompt = ({ text, part, onEdit }: EffectivePromptProps) => {
  const { t } = useTranslation('prompts');
  const actor = actorNameOf(part.actorType);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <CoreInstructions text={part.default.core} />
        <section aria-labelledby="studio-instructions" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 id="studio-instructions" className="font-mono text-sm">
              {INSTRUCTIONS_HEADING}
            </h3>
            <Button variant="link" size="sm" className="h-auto p-0" onClick={onEdit}>
              {t('studio.effective.edit')}
            </Button>
          </div>
          <MarkdownPreview text={text} imageLabel={imageLabelOf} />
        </section>
        <section aria-labelledby="studio-policy" className="flex flex-col gap-2">
          <h3 id="studio-policy" className={SECTION_HEADING}>
            {t('studio.effective.policy', { actor })}
          </h3>
          <PolicyNote part={part} />
        </section>
      </div>
      <aside aria-labelledby="studio-placeholders" className="flex flex-col gap-2">
        <h3 id="studio-placeholders" className={SECTION_HEADING}>
          {t('studio.effective.placeholders')}
        </h3>
        <Placeholders lines={effectivePlaceholdersOf(part, text)} />
      </aside>
    </div>
  );
};
