import { CLAUDE_GUIDANCE } from '@/mocks/fixtures/harness';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The harness of the first start's checklist, typed by the contract: selected, checked and with a
// model unless the test says otherwise. Imported by the tests only.
export const harnessView = (
  configuration: Partial<NonNullable<HarnessView['configuration']>> = {},
): HarnessView => ({
  id: 'claude-code',
  key: 'claude-code',
  name: 'Claude Code',
  description: '',
  available: true,
  selected: true,
  configuration: {
    binaryPath: null,
    resolvedBinaryPath: '/usr/local/bin/claude',
    authMode: 'account',
    defaultModelId: 'model-opus',
    status: 'ok',
    statusMessage: null,
    version: '2.1.0',
    checkedAt: null,
    checkedOn: null,
    answer: 'none',
    ...configuration,
  },
  models: [],
  credential: null,
  guidance: CLAUDE_GUIDANCE,
});
