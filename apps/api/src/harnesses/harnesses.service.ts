import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { assertFound, assertNoRefusal } from '../common/assert';
import type { CredentialInputBody } from '../credentials/credentials.types';
import { CredentialsService } from '../credentials/credentials.service';
import { RunnerOwnersService } from '../runners/runner-owners.service';
import { RunnerPresenceService } from '../runners/runner-presence.service';
import { HarnessMapper } from './harness.mapper';
import { HarnessDescriptors } from './descriptors/harness-descriptors';
import type { HarnessDescriptor } from './descriptors/harness-descriptor.port';
import { HarnessRepository } from './harness.repository';
import { HarnessUsageService } from './harness-usage.service';
import {
  DefaultModelNotOfHarness,
  HarnessNotAvailable,
  HarnessNotFound,
  ModelNotFound,
  NoHarnessSelected,
} from './harnesses.errors';
import type {
  ConfiguredBinary,
  HarnessHealth,
  HarnessReadiness,
  HarnessRecord,
  HarnessReportsInput,
} from './harnesses.interface';
import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type {
  UpdateHarnessConfigurationBody,
  UpdateModelBody,
  HarnessView,
} from './harnesses.types';
import type { HarnessRequest } from '@tillerly/runner/protocol/runners/runners.types';
import { HarnessCatalogueUtils } from './utils/harness-catalogue.utils';
import { HarnessReadinessUtils } from './utils/harness-readiness.utils';
import { HarnessSelectionUtils } from './utils/harness-selection.utils';
import { RunnerAnswerUtils } from '../runners/utils/runner-answer.utils';
import { RunnerAskUtils } from './utils/runner-ask.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';

// The harnesses of the catalogue as each member configured them in their tenant (D44): the one their
// agents run on, its login, their default model and the models they enable; and their person's machine
// part (D179): its CLI, and what their Runner last reported of it, on its machine (D57, D73)
// — the same in every tenant of theirs. Whether it is ready reads both: the API runs no CLI.
@Injectable()
export class HarnessesService {
  // The API key a run receives: none with the account login.
  private readonly apiKeys: Record<
    HarnessAuthMode,
    (harness: HarnessRecord, owner: OwnerRef) => Promise<string | null>
  > = {
    account: () => Promise.resolve(null),
    api_key: (harness, owner) => this.credentials.harnessApiKey(harness.id, owner),
  };

  // What the person's Runner is asked again after a change of what it reads, when it is
  // connected: the last ask of each is kept, null when it could not be asked.
  private readonly asks: Record<HarnessRequest, (id: string, owner: OwnerRef) => Promise<void>> = {
    check: async (id, owner) =>
      this.harnesses.recordAsk(
        id,
        await this.owners.userOf(owner),
        await this.presence.askIfConnected(owner, 'check'),
      ),
    usage: async (id, owner) =>
      this.usage.asked(
        id,
        await this.owners.userOf(owner),
        await this.presence.askIfConnected(owner, 'usage'),
      ),
  };

  constructor(
    private readonly harnesses: HarnessRepository,
    private readonly mapper: HarnessMapper,
    private readonly descriptors: HarnessDescriptors,
    private readonly credentials: CredentialsService,
    private readonly usage: HarnessUsageService,
    private readonly readinessRules: HarnessReadinessUtils,
    private readonly selection: HarnessSelectionUtils,
    private readonly runnerAsks: RunnerAskUtils,
    private readonly runnerAnswers: RunnerAnswerUtils,
    private readonly presence: RunnerPresenceService,
    private readonly owners: RunnerOwnersService,
    private readonly catalogue: HarnessCatalogueUtils,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(owner: OwnerRef): Promise<HarnessView[]> {
    return this.selection
      .resolved(await this.harnesses.list(owner))
      .map((harness) => this.toView(harness));
  }

  // The path of each harness's CLI the person set, and the login it is checked with — the account's
  // unless every member of theirs set an API key —, for their Runner.
  async configuredBinaries(
    userId: string,
    owners: readonly OwnerRef[],
  ): Promise<ConfiguredBinary[]> {
    return this.harnesses.binaries(userId, owners);
  }

  // The harness the member's agents run on: the one they selected, else the catalogue's default;
  // null only when the catalogue has none.
  async selected(owner: OwnerRef): Promise<HarnessRecord | null> {
    return (
      (await this.harnesses.findSelected(owner)) ??
      (await this.harnesses.findByKey(this.selection.defaultKey(), owner))
    );
  }

  // The key of the harness the member's agents run on: whose rules name their tools and files.
  async selectedKey(owner: OwnerRef): Promise<string> {
    return (await this.selected(owner))?.key ?? this.selection.defaultKey();
  }

  // What the API knows of the harness the member's agents run on: what a prompt says of it. null
  // when the catalogue has none, or no descriptor of its key.
  async selectedDescriptor(owner: OwnerRef): Promise<HarnessDescriptor | null> {
    return this.descriptors.find(await this.selectedKey(owner));
  }

  // The harness the member's agents run on, as the page shows it: what the alerts read.
  async selectedView(owner: OwnerRef): Promise<HarnessView | null> {
    const harness = await this.selected(owner);
    return harness && this.toView(harness);
  }

  async get(id: string, owner: OwnerRef): Promise<HarnessView> {
    const views = await this.list(owner);
    return assertFound(
      views.find((view) => view.id === id),
      () => new HarnessNotFound(id),
    );
  }

  async select(id: string, owner: OwnerRef): Promise<HarnessView> {
    const harness = await this.getOrThrow(id, owner);
    assertNoRefusal(this.isAvailable(harness) ? null : new HarnessNotAvailable(harness.name));
    await this.harnesses.select(id, owner);
    return this.get(id, owner);
  }

  // Saved at once. A change of what the member's Runner reads (the CLI, the login) asks it to check the
  // harness and read the usage again when it is connected; else it checks after its next hello,
  // which follows the API's changes every time it connects.
  async updateConfiguration(
    id: string,
    input: UpdateHarnessConfigurationBody,
    owner: OwnerRef,
  ): Promise<HarnessView> {
    const harness = await this.getOrThrow(id, owner);
    const unknownModel =
      input.defaultModelId && !harness.models.some((model) => model.id === input.defaultModelId);
    assertNoRefusal(unknownModel ? new DefaultModelNotOfHarness() : null);
    await this.harnesses.changeConfiguration(id, owner, await this.owners.userOf(owner), input);
    for (const request of this.runnerAsks.requestsOf(input)) {
      await this.asks[request](id, owner);
    }
    return this.get(id, owner);
  }

  // Check: the person's Runner is asked to check its harnesses now, and answers with a report;
  // refused RUNNER_OFFLINE when it is not connected.
  // Its API key is tested at once by the API (D216), the rest asked of the member's Runner.
  async check(id: string, owner: OwnerRef): Promise<void> {
    const harness = await this.getOrThrow(id, owner);
    await this.testApiKey(harness, owner);
    const askedAt = await this.presence.ask(owner, 'check');
    await this.harnesses.recordAsk(id, await this.owners.userOf(owner), askedAt);
  }

  // What a person's Runner found of the harnesses on its machine, at its hello and whenever it checks,
  // and the ask it answers (null: none): recorded on the person's machine part of each
  // harness of the catalogue (D179), with the machine's name; one it does not have is not recorded.
  async recordReports(
    userId: string,
    { reports, askedAt, machine }: HarnessReportsInput,
  ): Promise<void> {
    const reportedAt = new Date();
    for (const { id, key } of await this.harnesses.refs()) {
      for (const report of reports.filter((candidate) => candidate.key === key)) {
        await this.harnesses.recordReport(id, userId, { report, askedAt, machine, reportedAt });
      }
    }
  }

  // Whether a member's runs can start on the harness they run on, from their Runner's last report,
  // their API key of it (D30, D44) and their default model.
  async readiness(owner: OwnerRef): Promise<HarnessReadiness> {
    const harness = assertFound(await this.selected(owner), () => new NoHarnessSelected());
    const health = this.healthOf(harness);
    return {
      ok: health.status === 'ok',
      status: health.status,
      message: health.message ?? '',
      harnessId: harness.id,
      harnessKey: harness.key,
      descriptor: this.descriptors.get(harness.key),
      binaryPath: harness.configuration.resolvedBinaryPath,
      servers: harness.configuration.servers,
      apiKey: await this.apiKeys[harness.configuration.authMode](harness, owner),
      defaultModelKey: harness.configuration.defaultModelKey,
      version: harness.configuration.version,
    };
  }

  // The key is the API's to judge: tested at once of its vendor (D216), the readiness following it,
  // the Runner asked nothing.
  async saveApiKey(id: string, input: CredentialInputBody, owner: OwnerRef): Promise<HarnessView> {
    const harness = await this.getOrThrow(id, owner);
    await this.credentials.saveForHarness({ harnessId: id, input, owner });
    await this.testApiKey(harness, owner);
    return this.get(id, owner);
  }

  // The member's API key of the harness asked of its vendor (HarnessDescriptor.checkApiKey), its
  // verdict recorded on the key as a connector's test is: nothing without a key, nor for a harness
  // that knows no such check.
  private async testApiKey(harness: HarnessRecord, owner: OwnerRef): Promise<void> {
    const stored = await this.credentials.storedForHarness(harness.id, owner);
    if (stored === null) return;
    const verdict = await this.descriptors
      .get(harness.key)
      .checkApiKey(this.credentials.secretOf(stored).token ?? '', this.config.harnessApiUrl);
    if (verdict === null) return;
    await this.credentials.recordValidation({
      credential: stored,
      status: verdict.ok ? 'ok' : 'error',
      message: verdict.message,
    });
  }

  async deleteApiKey(id: string, owner: OwnerRef): Promise<HarnessView> {
    await this.getOrThrow(id, owner);
    await this.credentials.deleteForHarness(id, owner);
    return this.get(id, owner);
  }

  // The member's choice of a model of the catalogue: enabled or not, for them only.
  async updateModel(id: string, input: UpdateModelBody, owner: OwnerRef): Promise<HarnessView> {
    const model = assertFound(await this.harnesses.findModel(id), () => new ModelNotFound(id));
    await this.harnesses.changeModel(id, owner, input);
    return this.get(model.harnessId, owner);
  }

  // Creates the catalogue's harnesses and models on first start, from the harnesses' plug-ins (D105);
  // only what is missing is added. A member's configuration is written by their first change, and
  // read as the defaults until then.
  async ensureDefaults(): Promise<void> {
    for (const plugin of this.catalogue.all()) {
      const id = await this.harnesses.ensureHarness(plugin.harness);
      for (const model of plugin.models) {
        await this.harnesses.ensureModel(id, model);
      }
    }
  }

  private healthOf(harness: HarnessRecord): HarnessHealth {
    return this.readinessRules.healthOf({ harness, now: new Date() });
  }

  private isAvailable(harness: HarnessRecord): boolean {
    return harness.available && this.descriptors.has(harness.key);
  }

  private async getOrThrow(id: string, owner: OwnerRef): Promise<HarnessRecord> {
    return assertFound(await this.harnesses.findById(id, owner), () => new HarnessNotFound(id));
  }

  private toView(harness: HarnessRecord): HarnessView {
    const { askedAt, answeredAskAt, reportedAt } = harness.configuration;
    return this.mapper.toView(harness, {
      available: this.isAvailable(harness),
      guidance: this.catalogue.guidanceOf(harness.key),
      credential: harness.credential && this.credentials.summarize(harness.credential),
      health: this.healthOf(harness),
      answer: this.runnerAnswers.answerOf(
        { askedAt, answeredAskAt, answeredAt: reportedAt },
        new Date(),
      ),
    });
  }
}
