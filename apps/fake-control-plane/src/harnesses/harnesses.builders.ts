import type { CaseTable } from '../common/utils/cases.types';
import type { CasesUtils } from '../common/utils/cases.utils';
import type { RowsUtils } from '../common/utils/rows.utils';
import {
  CLAUDE_DEFAULT_MODEL_KEY,
  CLAUDE_GUIDANCE,
  CLAUDE_HARNESS,
  CLAUDE_MODELS,
} from '@tillerly/contracts/harnesses/claude/claude.constants';
import type {
  HarnessConfigurationView,
  HarnessUsageView,
  HarnessView,
  ModelView,
  UpdateHarnessConfigurationBody,
} from '@tillerly/contracts/harnesses/harnesses.types';
import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import type { RunnerUsageBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import type { HarnessReport } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { AcmeWorld } from '../world/acme-world';
import {
  EXAMPLE_CLI_PATH,
  EXAMPLE_CLI_VERSION,
  EXAMPLE_HARNESS_ID,
  EXAMPLE_USAGE_WINDOWS,
  MODEL_ID_PREFIX,
} from './harnesses.constants';
import type { HarnessParts, HarnessesState } from './harnesses.interface';
import type { UsageReading } from './harnesses.types';

// The views of the harnesses, every field written: the example's Claude Code — its CLI found and
// logged in on the example person's machine, its models all enabled —, and each change of it.
export class HarnessesBuilders {
  // A reading of the usage by its outcome.
  private readonly readings: CaseTable<
    UsageReading,
    'outcome',
    HarnessUsageView,
    HarnessUsageView
  > = {
    ok: (reading, usage) => ({
      harnessId: usage.harnessId,
      state: 'ok',
      windows: reading.windows,
      details: reading.details,
      message: null,
      readAt: this.world.now(),
      answer: 'none',
    }),
    error: (reading, usage) => ({
      harnessId: usage.harnessId,
      state: 'error',
      windows: usage.windows,
      details: usage.details,
      message: reading.message,
      readAt: usage.readAt,
      answer: 'none',
    }),
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly rows: RowsUtils,
    private readonly cases: CasesUtils,
  ) {}

  stateOf(): HarnessesState {
    const harness = this.example();
    return { harnesses: [harness], usages: new Map([[harness.id, this.exampleUsage(harness.id)]]) };
  }

  // The harness with the parts that differ: whether it is selected, its configuration, its models
  // and its API key's summary.
  rebuilt(harness: HarnessView, parts: HarnessParts): HarnessView {
    return {
      id: harness.id,
      key: harness.key,
      name: harness.name,
      description: harness.description,
      available: harness.available,
      selected: parts.selected,
      configuration: parts.configuration,
      models: parts.models,
      credential: parts.credential,
      guidance: harness.guidance,
    };
  }

  // The parts of a harness as they are.
  partsOf(harness: HarnessView): HarnessParts {
    return {
      selected: harness.selected,
      configuration: harness.configuration,
      models: harness.models,
      credential: harness.credential,
    };
  }

  // A model of the catalogue, on or off: the one of `modelId` as asked, every other as it was.
  modelToggled(model: ModelView, modelId: string, enabled: boolean): ModelView {
    return {
      id: model.id,
      key: model.key,
      name: model.name,
      enabled: model.id === modelId ? enabled : model.enabled,
    };
  }

  // PATCH /api/tenants/:tenantId/harnesses/:id/configuration: each field given replaces its own.
  // Unlike the API, the fake asks the Runner nothing on a change of the CLI or the login: the
  // configuration's answer is kept as it was, and a check is asked by POST
  // /api/tenants/:tenantId/harnesses/:id/check.
  configured(
    configuration: HarnessConfigurationView,
    body: UpdateHarnessConfigurationBody,
  ): HarnessConfigurationView {
    return {
      binaryPath: this.rows.patched(body.binaryPath, configuration.binaryPath),
      resolvedBinaryPath: configuration.resolvedBinaryPath,
      authMode: body.authMode ?? configuration.authMode,
      defaultModelId: this.rows.patched(body.defaultModelId, configuration.defaultModelId),
      status: configuration.status,
      statusMessage: configuration.statusMessage,
      version: configuration.version,
      checkedAt: configuration.checkedAt,
      checkedOn: configuration.checkedOn,
      answer: configuration.answer,
    };
  }

  // The CLI's path given (PATCH /api/tenants/:tenantId/harnesses/:id/configuration), in the
  // person's machine part (D179): the rest of it kept.
  machineConfigured(
    configuration: HarnessConfigurationView,
    body: UpdateHarnessConfigurationBody,
  ): HarnessConfigurationView {
    return {
      binaryPath: this.rows.patched(body.binaryPath, configuration.binaryPath),
      resolvedBinaryPath: configuration.resolvedBinaryPath,
      authMode: configuration.authMode,
      defaultModelId: configuration.defaultModelId,
      status: configuration.status,
      statusMessage: configuration.statusMessage,
      version: configuration.version,
      checkedAt: configuration.checkedAt,
      checkedOn: configuration.checkedOn,
      answer: configuration.answer,
    };
  }

  // A tenant's configuration as a person reads it (D179): the machine's part theirs — the CLI's
  // path and what their Runner last reported of it —, the login and the default model the tenant's.
  ofPerson(
    machine: HarnessConfigurationView,
    tenant: HarnessConfigurationView,
  ): HarnessConfigurationView {
    return {
      binaryPath: machine.binaryPath,
      resolvedBinaryPath: machine.resolvedBinaryPath,
      authMode: tenant.authMode,
      defaultModelId: tenant.defaultModelId,
      status: machine.status,
      statusMessage: machine.statusMessage,
      version: machine.version,
      checkedAt: machine.checkedAt,
      checkedOn: machine.checkedOn,
      answer: machine.answer,
    };
  }

  // Whether the Runner's answer to a check is awaited.
  answering(
    configuration: HarnessConfigurationView,
    answer: RunnerAnswer,
  ): HarnessConfigurationView {
    return {
      binaryPath: configuration.binaryPath,
      resolvedBinaryPath: configuration.resolvedBinaryPath,
      authMode: configuration.authMode,
      defaultModelId: configuration.defaultModelId,
      status: configuration.status,
      statusMessage: configuration.statusMessage,
      version: configuration.version,
      checkedAt: configuration.checkedAt,
      checkedOn: configuration.checkedOn,
      answer,
    };
  }

  // What the Runner of a machine found of the harness (POST /api/runner/harnesses).
  reported(
    configuration: HarnessConfigurationView,
    report: HarnessReport,
    machine: string,
  ): HarnessConfigurationView {
    return {
      binaryPath: configuration.binaryPath,
      resolvedBinaryPath: report.binaryPath,
      authMode: configuration.authMode,
      defaultModelId: configuration.defaultModelId,
      status: report.ok ? 'ok' : 'error',
      statusMessage: report.ok ? null : report.message,
      version: report.version,
      checkedAt: report.checkedAt,
      checkedOn: machine,
      answer: 'none',
    };
  }

  // Whether the Runner's answer to a reading of the usage is awaited.
  usageAnswering(usage: HarnessUsageView, answer: RunnerAnswer): HarnessUsageView {
    return {
      harnessId: usage.harnessId,
      state: usage.state,
      windows: usage.windows,
      details: usage.details,
      message: usage.message,
      readAt: usage.readAt,
      answer,
    };
  }

  // What the Runner read of the plan usage (POST /api/runner/usage): its limits, or why it could
  // not — the limits read before kept.
  usageRead(usage: HarnessUsageView, body: RunnerUsageBody): HarnessUsageView {
    return this.cases.handle(this.readings, 'outcome', body.reading, usage);
  }

  private example(): HarnessView {
    return {
      id: EXAMPLE_HARNESS_ID,
      key: CLAUDE_HARNESS.key,
      name: CLAUDE_HARNESS.name,
      description: CLAUDE_HARNESS.description,
      available: CLAUDE_HARNESS.available,
      selected: true,
      configuration: {
        binaryPath: null,
        resolvedBinaryPath: EXAMPLE_CLI_PATH,
        authMode: 'account',
        defaultModelId: `${MODEL_ID_PREFIX}${CLAUDE_DEFAULT_MODEL_KEY}`,
        status: 'ok',
        statusMessage: null,
        version: EXAMPLE_CLI_VERSION,
        checkedAt: this.world.isoAgo(0),
        checkedOn: null,
        answer: 'none',
      },
      models: CLAUDE_MODELS.map((model) => ({
        id: `${MODEL_ID_PREFIX}${model.key}`,
        key: model.key,
        name: model.name,
        enabled: true,
      })),
      credential: null,
      guidance: {
        account: CLAUDE_GUIDANCE.account,
        keyVendor: CLAUDE_GUIDANCE.keyVendor,
        keyConsole: CLAUDE_GUIDANCE.keyConsole,
        apiKeyEnv: CLAUDE_GUIDANCE.apiKeyEnv,
        command: CLAUDE_GUIDANCE.command,
        login: CLAUDE_GUIDANCE.login,
        loginCommand: CLAUDE_GUIDANCE.loginCommand,
        cliLookup: CLAUDE_GUIDANCE.cliLookup,
        usageCommand: CLAUDE_GUIDANCE.usageCommand,
      },
    };
  }

  private exampleUsage(harnessId: string): HarnessUsageView {
    return {
      harnessId,
      state: 'ok',
      windows: EXAMPLE_USAGE_WINDOWS.map((window) => ({
        label: window.label,
        percent: window.percent,
        resets: window.resets,
      })),
      details: null,
      message: null,
      readAt: this.world.isoAgo(0),
      answer: 'none',
    };
  }
}
