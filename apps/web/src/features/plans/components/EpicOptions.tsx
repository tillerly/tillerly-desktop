import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CommandGroup, CommandItem } from '@tillerly/ui/atoms/command';
import { Async } from '@tillerly/ui/organisms/Async';
import { usePlanEpics } from '../queries';
import type { TrackerEpic } from '@tillerly/contracts/connectors/trackers/trackers.types';

// A line of the list that is not a choice: why there is no epic to choose.
const EpicNote = ({ children }: { children: ReactNode }) => (
  <p className="px-2 py-1.5 text-sm text-muted-foreground">{children}</p>
);

interface EpicItemsProps {
  epics: TrackerEpic[];
  onPick: (epic: TrackerEpic) => void;
}

const EpicItems = ({ epics, onPick }: EpicItemsProps) => {
  const { t } = useTranslation('plans');
  if (epics.length === 0) {
    return <EpicNote>{t('epic.noMatch')}</EpicNote>;
  }
  return (
    <CommandGroup heading={t('epic.open')}>
      {epics.map((epic) => (
        <CommandItem key={epic.key} value={epic.key} onSelect={() => onPick(epic)}>
          <span className="font-medium">{epic.key}</span>
          <span className="truncate text-muted-foreground">{epic.summary}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  );
};

interface EpicOptionsProps {
  projectIds: string[];
  search: string;
  onPick: (epic: TrackerEpic) => void;
}

// The open epics of the repositories' trackers. A site that cannot be read is named, and none of its
// epics is offered: no key is typed by hand.
export const EpicOptions = ({ projectIds, search, onPick }: EpicOptionsProps) => {
  const { t } = useTranslation('plans');
  const epics = usePlanEpics({ projectIds, search });
  if (projectIds.length === 0) {
    return <EpicNote>{t('epic.pickRepository')}</EpicNote>;
  }
  return (
    <Async query={epics} loading={<EpicNote>{t('epic.loading')}</EpicNote>}>
      {({ epics: found, failures }) => (
        <>
          {failures.map((failure) => (
            <EpicNote key={failure.siteUrl}>
              {t('epic.unreadable', { site: failure.siteUrl })}
            </EpicNote>
          ))}
          <EpicItems epics={found} onPick={onPick} />
        </>
      )}
    </Async>
  );
};
