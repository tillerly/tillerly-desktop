import type {
  PromptSourceKind,
  ActorPromptsView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { ChevronDownIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { NewPromptDialog } from './NewPromptDialog';

interface StartProps {
  label: string;
  note: string;
  onSelect: () => void;
}

// One way to start: what it does, and one sentence on it.
const Start = ({ label, note, onSelect }: StartProps) => (
  <DropdownMenuItem className="flex flex-col items-start gap-0.5" onSelect={onSelect}>
    <span className="font-medium">{label}</span>
    <span className="text-xs text-text-3">{note}</span>
  </DropdownMenuItem>
);

// New prompt, the header's one action (07-PROMPTS.md; D170): start from the default — the first, the
// one recommended —, from scratch, or from one of the member's versions, each with one sentence and
// each opening the dialog on the choice made.
export const NewPromptMenu = ({ part }: { part: ActorPromptsView }) => {
  const { t } = useTranslation('prompts');
  const [source, setSource] = useState<PromptSourceKind | null>(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            {t('newPrompt.open')}
            <ChevronDownIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <Start
            label={t('newPrompt.fromDefault')}
            note={t('newPrompt.fromDefaultNote')}
            onSelect={() => setSource('default')}
          />
          <Start
            label={t('newPrompt.blank')}
            note={t('newPrompt.blankNote')}
            onSelect={() => setSource('blank')}
          />
          <Start
            label={t('newPrompt.fromVersion')}
            note={t('newPrompt.fromVersionNote')}
            onSelect={() => setSource('version')}
          />
        </DropdownMenuContent>
      </DropdownMenu>
      <NewPromptDialog
        part={part}
        source={source ?? 'default'}
        open={source !== null}
        onOpenChange={(open) => !open && setSource(null)}
      />
    </>
  );
};
