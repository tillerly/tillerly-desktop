import type { RunPrompt } from '../../src/runs/runs.interface';

// The revisions (prompt_revisions.hash) a run's prompt was read with, as the tests name them.
export const CORE_REVISION = 'core-revision-1';
export const INSTRUCTIONS_REVISION = 'instructions-revision-1';

// What a run records of its actor's Default prompt: no version, and the revisions of both parts.
export const DEFAULT_PROMPT: RunPrompt = {
  versionId: null,
  coreRevision: CORE_REVISION,
  defaultInstructionsRevision: INSTRUCTIONS_REVISION,
};

// What a run records of a version of its owner's Custom prompt: no Default instructions ran.
export const versionPrompt = (versionId: string): RunPrompt => ({
  versionId,
  coreRevision: CORE_REVISION,
  defaultInstructionsRevision: null,
});

// What a resumed planner turn records of a conversation that recorded none (started before sessions recorded their prompt).
export const NO_PROMPT_RECORDED: RunPrompt = {
  versionId: null,
  coreRevision: null,
  defaultInstructionsRevision: null,
};
