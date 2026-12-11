import { ActivateConfirm } from '../../components/ActivateConfirm';
import type { StudioState } from '../use-studio';
import { RestoreConfirm } from './RestoreConfirm';
import type { Asked } from './use-asked';
import type {
  ActorPromptsView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface AskedDialogsProps {
  prompt: PromptView;
  part: ActorPromptsView;
  studio: StudioState;
  asked: Asked;
}

// The two questions a version's Restore and Activate ask (07-PROMPTS.md, The Studio's confirmations).
export const AskedDialogs = ({ prompt, part, studio, asked }: AskedDialogsProps) => (
  <>
    <RestoreConfirm
      prompt={prompt}
      studio={studio}
      version={asked.restoring}
      onClose={asked.close}
      returnFocusTo={asked.opener}
    />
    <ActivateConfirm
      part={part}
      name={prompt.name}
      version={asked.activating}
      onClose={asked.close}
      returnFocusTo={asked.opener}
    />
  </>
);
