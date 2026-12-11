import type { HarnessConfigurationView } from '@tillerly/contracts/harnesses/harnesses.types';
import type { RunnerUsageBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// What a Runner read of the plan usage: its limits, or why it could not.
export type UsageReading = RunnerUsageBody['reading'];

// A change of the person's machine part of a harness's configuration (D179).
export type ConfigurationChange = (
  configuration: HarnessConfigurationView,
) => HarnessConfigurationView;
