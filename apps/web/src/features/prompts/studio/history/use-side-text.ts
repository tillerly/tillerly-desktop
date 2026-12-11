import type { QueryState } from '@tillerly/ui/organisms/Async';
import { useRevision, useVersion } from '../../queries';
import { sideSourceOf, sideTextOf, type HistorySide, type SideFacts } from './history';

// The text of a side of the history: the draft as typed, a version read (never changes), the
// revision the prompt started from (never changes), or the current Default instructions.
export const useSideText = (facts: SideFacts, side: HistorySide): QueryState<string> => {
  const source = sideSourceOf(facts, side);
  const version = useVersion(
    source.version?.promptId ?? facts.prompt.id,
    source.version?.number ?? null,
  );
  const revision = useRevision(source.revision);
  return sideTextOf(source, version, revision);
};
