import { useTranslation } from 'react-i18next';
import { cn } from '@tillerly/ui/lib/utils';
import { unknownPlaceholdersOf, type KnownPlaceholders } from '../placeholders';
import { holdsCrlf, type CursorPosition } from '@tillerly/ui/organisms/editor-text';
import {
  characterCountOf,
  fitsTheBound,
  positionLineOf,
  tooLongLineOf,
  unknownCountLineOf,
} from '../studio';

interface StatusLineProps {
  text: string;
  cursor: CursorPosition;
  known: KnownPlaceholders;
}

// A part of the line said only when it applies.
const Part = ({ shown, text, className }: { shown: boolean; text: string; className?: string }) => {
  if (!shown) {
    return null;
  }
  return <span className={className}>{text}</span>;
};

// The status line under the text (07-PROMPTS.md): its length against the API's bound, where the
// cursor is, the placeholders its actor never fills, and the line breaks it keeps.
export const StatusLine = ({ text, cursor, known }: StatusLineProps) => {
  const { t } = useTranslation('prompts');
  const fits = fitsTheBound(text);
  const unknown = unknownPlaceholdersOf(text, known).length;
  return (
    <div className="flex h-7 shrink-0 items-center gap-3 border-t px-3 font-mono text-xs text-text-3">
      <span className={cn(!fits && 'text-destructive')}>{characterCountOf(text.length)}</span>
      <Part shown={!fits} text={tooLongLineOf(text.length)} className="text-destructive" />
      <span>{positionLineOf(cursor)}</span>
      <Part shown={unknown > 0} text={unknownCountLineOf(unknown)} className="text-destructive" />
      <Part shown={holdsCrlf(text)} text={t('studio.status.crlf')} />
    </div>
  );
};
