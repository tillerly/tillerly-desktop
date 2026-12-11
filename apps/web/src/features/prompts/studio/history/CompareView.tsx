import type { EditorView } from '@codemirror/view';
import { ChevronDownIcon, ChevronUpIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { Async } from '@tillerly/ui/organisms/Async';
import { WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { TextCompare } from '@tillerly/ui/organisms/TextCompare';
import { changeCountOf, goToChange, type CompareLayout } from '@tillerly/ui/organisms/text-compare';
import { compareExtensionsOf } from '@tillerly/ui/organisms/editor-extensions';
import { placeholderSpecOf } from '../placeholders';
import type { StudioState } from '../use-studio';
import {
  bothOf,
  changeCountLineOf,
  compareWordsOf,
  firstLayoutOf,
  layoutOf,
  layoutOptionsOf,
  sameTextsOf,
  type ComparePair,
  type TextPair,
} from './history';
import { closeOnEscape } from './panel';
import { SidePicker } from './SidePicker';
import { useSideText } from './use-side-text';
import type {
  ActorPromptsView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface CompareViewProps {
  prompt: PromptView;
  part: ActorPromptsView;
  studio: StudioState;
}

type ComparingProps = CompareViewProps & { pair: ComparePair };

// The bar: each side a picker, the layout, Close.
const CompareBar = ({
  studio,
  pair,
  layout,
  onLayout,
}: Omit<ComparingProps, 'prompt' | 'part'> & {
  layout: CompareLayout;
  onLayout: (layout: CompareLayout) => void;
}) => {
  const { t } = useTranslation('prompts');
  return (
    <div className="flex flex-wrap items-center gap-3 border-b bg-muted px-3 py-2">
      <SidePicker
        label={t('studio.compare.first')}
        sides={studio.sides}
        value={pair.first}
        onChange={(first) => studio.openCompare({ first, second: pair.second })}
      />
      <SidePicker
        label={t('studio.compare.second')}
        sides={studio.sides}
        value={pair.second}
        onChange={(second) => studio.openCompare({ first: pair.first, second })}
      />
      <Segmented
        label={t('studio.compare.layout')}
        size="sm"
        options={layoutOptionsOf()}
        value={layout}
        onChange={(value) => onLayout(layoutOf(value))}
      />
      <Button variant="ghost" size="sm" className="ml-auto" onClick={studio.closeVersion}>
        <XIcon />
        {t('studio.compare.close')}
      </Button>
    </div>
  );
};

// The changes: how many, and the next and the previous one (F7, ⇧F7 in the text).
const ChangeSteps = ({ texts, view }: { texts: TextPair; view: EditorView | null }) => {
  const { t } = useTranslation('prompts');
  const step = (forward: boolean) => () => view !== null && goToChange(view, forward);
  return (
    <div className="flex items-center gap-1 border-b px-3 py-1 text-xs text-text-2">
      <span role="status">{changeCountLineOf(changeCountOf(texts.first, texts.second))}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        className="ml-auto"
        aria-label={t('studio.compare.previous')}
        title={t('studio.compare.previous')}
        onClick={step(false)}
      >
        <ChevronUpIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t('studio.compare.next')}
        title={t('studio.compare.next')}
        onClick={step(true)}
      >
        <ChevronDownIcon />
      </Button>
    </div>
  );
};

// The two texts compared — or, the same, said so instead of an empty comparison.
const Compared = ({
  studio,
  pair,
  texts,
  layout,
}: Omit<ComparingProps, 'prompt' | 'part'> & { texts: TextPair; layout: CompareLayout }) => {
  const [view, setView] = useState<EditorView | null>(null);
  if (texts.first === texts.second) {
    return (
      <div className="p-4">
        <Notice level="info" title={sameTextsOf(pair)} />
      </div>
    );
  }
  return (
    <>
      <ChangeSteps texts={texts} view={view} />
      <TextCompare
        first={texts.first}
        second={texts.second}
        layout={layout}
        extensions={compareExtensionsOf(placeholderSpecOf(studio.known))}
        words={compareWordsOf(pair)}
        onView={setView}
        className="flex-1"
      />
    </>
  );
};

const Comparing = ({ prompt, part, studio, pair }: ComparingProps) => {
  const wide = useMediaQuery(WIDE_PANES);
  const [layout, setLayout] = useState(() => firstLayoutOf(wide));
  const facts = { prompt, part, draftText: studio.text };
  const first = useSideText(facts, pair.first);
  const second = useSideText(facts, pair.second);
  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(event) => closeOnEscape(event, studio.closeVersion)}
    >
      <CompareBar studio={studio} pair={pair} layout={layout} onLayout={setLayout} />
      <Async query={bothOf(first, second)}>
        {(texts) => <Compared studio={studio} pair={pair} texts={texts} layout={layout} />}
      </Async>
    </div>
  );
};

// A comparison (?compare=<a>..<b>, 07-PROMPTS.md, Compare): @codemirror/merge in the editor panel,
// read-only both sides, the draft untouched beneath it; Close or Esc goes back to the draft.
export const CompareView = ({ prompt, part, studio }: CompareViewProps) => {
  if (studio.compare === null) {
    return null;
  }
  return <Comparing prompt={prompt} part={part} studio={studio} pair={studio.compare} />;
};
