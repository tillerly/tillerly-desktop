import type { HarnessUsageState } from '@tillerly/contracts/harnesses/harnesses.types';
import type { ComponentType } from 'react';
import { FailedReadingNotice } from './components/FailedReadingNotice';
import { UnreadNote } from './components/UnreadNote';
import { UsageNote } from './components/UsageNote';

// How the message of a reading is shown, by its state: a failed reading is a notice (the windows
// under it are the ones read before), an API key or an unsupported harness a plain sentence the API
// words, a usage not read yet the page's own sentence. A reading of the limits says nothing beside
// them.
export const USAGE_MESSAGE: Record<HarnessUsageState, ComponentType<{ message: string }> | null> = {
  ok: null,
  error: FailedReadingNotice,
  api_key: UsageNote,
  unsupported: UsageNote,
  unread: UnreadNote,
};
