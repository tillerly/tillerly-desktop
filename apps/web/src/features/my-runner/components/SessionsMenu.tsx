import type { SessionsChoice } from '@tillerly/contracts/runs/pause/pause.types';
import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { ASKED_FIRST, CHOICE_LABEL, choicesOf } from '../pause';
import { useSessionsChoice } from '../use-sessions-choice';

interface SessionsMenuProps {
  mine: MyRunnerView;
  // The button that opens it.
  children: ReactNode;
}

// Pause, Resume and Stop now (D204), in a menu under the button given: Stop now asked first, as it ends
// what runs. Nothing when there is nothing to choose.
export const SessionsMenu = ({ mine, children }: SessionsMenuProps) => {
  const { t } = useTranslation('pause');
  const { choose, pending } = useSessionsChoice();
  const [asking, setAsking] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const choices = choicesOf(mine);
  if (choices.length === 0) {
    return null;
  }
  const select = (choice: SessionsChoice) =>
    ASKED_FIRST[choice] ? setAsking(true) : choose(choice);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger ref={trigger} asChild disabled={pending}>
          {children}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {choices.map((choice) => (
            <DropdownMenuItem key={choice} onSelect={() => select(choice)}>
              {t(CHOICE_LABEL[choice])}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        returnFocusTo={trigger}
        title={t('stop.title')}
        description={t('stop.description', { count: mine.runner?.runningSessions ?? 0 })}
        confirmLabel={t('stop.confirm')}
        destructive
        onConfirm={() => choose('stop')}
      />
    </>
  );
};
