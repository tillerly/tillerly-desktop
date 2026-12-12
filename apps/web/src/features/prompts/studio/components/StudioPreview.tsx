import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { optionOf } from '@tillerly/ui/lib/form/form';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { MarkdownPreview } from '@tillerly/ui/organisms/MarkdownPreview';
import {
  holdsHtml,
  imageLabelOf,
  PREVIEW_KINDS,
  previewKindOptionsOf,
  type PreviewKind,
} from '../studio';
import { EffectivePrompt } from './EffectivePrompt';
import type { ActorPromptsView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface StudioPreviewProps {
  shown: boolean;
  text: string;
  part: ActorPromptsView;
  // Edit, from the Effective prompt: back to the text in Markdown.
  onEdit: () => void;
}

// HTML in the text is shown as text, said once above the preview (07-PROMPTS.md).
const HtmlNotice = ({ text }: { text: string }) => {
  const { t } = useTranslation('prompts');
  if (!holdsHtml(text)) {
    return null;
  }
  return (
    <Notice level="info" title={t('studio.preview.htmlTitle')}>
      {t('studio.preview.html')}
    </Notice>
  );
};

const PreviewOf = ({
  kind,
  text,
  part,
  onEdit,
}: Omit<StudioPreviewProps, 'shown'> & { kind: PreviewKind }) => {
  if (kind === 'effective') {
    return <EffectivePrompt text={text} part={part} onEdit={onEdit} />;
  }
  return <MarkdownPreview text={text} imageLabel={imageLabelOf} />;
};

// Preview (07-PROMPTS.md): the text rendered, no HTML run, images as their words; or the Effective
// prompt, what a session of the actor is told. Rendered only while shown: a hidden preview would
// parse the text at every keystroke.
export const StudioPreview = ({ shown, text, part, onEdit }: StudioPreviewProps) => {
  const { t } = useTranslation('prompts');
  const [kind, setKind] = useState<PreviewKind>('this');
  if (!shown) {
    return null;
  }
  return (
    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l p-6 first:border-l-0">
      <Segmented
        label={t('studio.preview.kind')}
        size="sm"
        className="w-fit"
        options={previewKindOptionsOf()}
        value={kind}
        onChange={(value) => setKind(optionOf(PREVIEW_KINDS, value, kind))}
      />
      <HtmlNotice text={text} />
      <PreviewOf kind={kind} text={text} part={part} onEdit={onEdit} />
    </div>
  );
};
