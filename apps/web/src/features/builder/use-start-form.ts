import { useState } from 'react';
import {
  DEFAULT_START_MODE,
  defaultRepositoryOf,
  startBodyOf,
  type StartMode,
} from './builder-start';
import { useStartBuilderTicket } from './queries';
import type { ProjectTicketRepository } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type { BuilderTicketDetailView } from '@tillerly/contracts/builder/builder.types';

// A refused Start is said under its button, by the mutation's error.
const SAID_UNDER_THE_BUTTON = () => undefined;

// What follows a Start, once the API took it: a toast, the page moving on.
export type StartedHandler = (started: BuilderTicketDetailView, mode: StartMode) => void;

interface StartFormOptions {
  ticketKey: string;
  // The projects it can start in, those whose filters read it first (D132).
  repositories: ProjectTicketRepository[];
  onStarted: StartedHandler;
}

// What Start Workflow asks of a ticket, wherever it is asked (the detail of Start Workflow, a bug's
// item on Work): the repository, the branch (D136) and the way it starts, with a plan unless the
// member chooses otherwise; and the one write. Its follow-up comes after the promise, not the
// mutation's callbacks: the list read again may unmount the form once the ticket is in the Builder,
// and TanStack Query drops the callbacks of an unmounted caller.
export const useStartForm = ({ ticketKey, repositories, onStarted }: StartFormOptions) => {
  const start = useStartBuilderTicket();
  const [projectId, setProjectId] = useState(() => defaultRepositoryOf({ repositories }));
  const [branch, setBranch] = useState<string | null>(null);
  const [mode, setMode] = useState(DEFAULT_START_MODE);
  return {
    start,
    projectId,
    branch,
    mode,
    // A branch is one repository's: another repository starts on a new one until one of its is
    // chosen.
    chooseRepository: (chosen: string) => {
      setProjectId(chosen);
      setBranch(null);
    },
    setBranch,
    setMode,
    submit: () =>
      void start
        .mutateAsync(startBodyOf(ticketKey, projectId, mode, branch))
        .then((started) => onStarted(started, mode), SAID_UNDER_THE_BUTTON),
  };
};

export type StartForm = ReturnType<typeof useStartForm>;
