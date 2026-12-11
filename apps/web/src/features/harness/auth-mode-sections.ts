import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { ComponentType } from 'react';
import { AccountLoginHint } from './components/AccountLoginHint';
import { ApiKeySection } from './components/ApiKeySection';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// What the configuration shows under the toggle, for the way the harness logs in: how to log in
// again with the account, or the API key stored here.
export const AUTH_MODE_SECTION: Record<HarnessAuthMode, ComponentType<{ harness: HarnessView }>> = {
  account: AccountLoginHint,
  api_key: ApiKeySection,
};
