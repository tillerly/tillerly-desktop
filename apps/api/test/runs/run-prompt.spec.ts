import { describe, expect, test } from 'vitest';
import type { RunPromptFacts } from '../../src/runs/views/views.interface';
import { RunPromptUtils } from '../../src/runs/views/utils/run-prompt.utils';

// `RunPromptUtils.viewOf`, the prompt a run ran as its page reads it: a version of a Custom prompt
// named with its prompt, number and core's revision; the first version; the Default prompt with
// both revisions; and with none for a run not started or started before the runs recorded it.
const prompts = new RunPromptUtils();

// A run's facts, as its row holds them: the Default prompt with its revisions unless a test says.
const factsOf = (
  version: RunPromptFacts['version'],
  firstVersion: boolean,
  coreRevision: string | null = 'core-1',
  instructionsRevision: string | null = 'instructions-1',
): RunPromptFacts => ({ version, firstVersion, coreRevision, instructionsRevision });

const CAREFUL = { promptId: 'prompt-1', name: 'Careful resolver', number: 3 };

describe('RunPromptUtils.viewOf: the prompt a run ran, as its page reads it', () => {
  test('Given a run that recorded a version, when its prompt is read, then it names the prompt, its name, the version’s number and the core’s revision', () => {
    expect(prompts.viewOf(factsOf(CAREFUL, false, 'core-1', null))).toEqual({
      kind: 'version',
      promptId: 'prompt-1',
      name: 'Careful resolver',
      number: 3,
      coreRevision: 'core-1',
    });
  });

  test('Given a run of the first version, which recorded no version, when its prompt is read, then it is a run of the first version', () => {
    expect(prompts.viewOf(factsOf(null, true, null, null))).toEqual({ kind: 'firstVersion' });
  });

  test('Given a run that recorded no version on the Default instructions, when its prompt is read, then it is the Default prompt with both revisions', () => {
    expect(prompts.viewOf(factsOf(null, false))).toEqual({
      kind: 'default',
      coreRevision: 'core-1',
      instructionsRevision: 'instructions-1',
    });
  });

  test('Given a run not started, or started before the runs recorded their prompt, when its prompt is read, then it is the Default prompt with no revision', () => {
    expect(prompts.viewOf(factsOf(null, false, null, null))).toEqual({
      kind: 'default',
      coreRevision: null,
      instructionsRevision: null,
    });
  });
});
