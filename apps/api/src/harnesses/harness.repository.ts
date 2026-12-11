import type {
  ConfiguredBinary,
  HarnessReportInput,
  HarnessConfigurationChange,
  HarnessDefaults,
  HarnessMachineRecord,
  HarnessRecord,
  HarnessRef,
  ModelChange,
  ModelDefaults,
  ModelRecord,
} from './harnesses.interface';
import type { OwnerRef } from '../tenancy/tenancy.interface';

// The catalogue of harnesses and models, the code's; each member's configuration of them in their tenant
// and choice of the models (D44); and each person's machine part of them (user_harnesses, D179): the
// CLI's path and what their Runner last reported. A write makes its row when there was none.
export abstract class HarnessRepository {
  // The available first, then by name; each with the member's configuration, their person's machine
  // part and the member's API key (D30).
  abstract list(owner: OwnerRef): Promise<HarnessRecord[]>;

  // Every harness of the catalogue, by id and key.
  abstract refs(): Promise<HarnessRef[]>;

  // The path of each harness's CLI the person set, and the login it is checked with — from the logins
  // of these members of theirs —, for their Runner.
  abstract binaries(userId: string, owners: readonly OwnerRef[]): Promise<ConfiguredBinary[]>;

  abstract findById(id: string, owner: OwnerRef): Promise<HarnessRecord | null>;

  abstract findByKey(key: string, owner: OwnerRef): Promise<HarnessRecord | null>;

  // The harness the member selected; null when they selected none.
  abstract findSelected(owner: OwnerRef): Promise<HarnessRecord | null>;

  // The same, without the member's key: for what reads the CLI.
  abstract findMachine(id: string, owner: OwnerRef): Promise<HarnessMachineRecord | null>;

  // One harness selected per member (harnesses_configurations_one_selected_per_member): their others
  // are not, in the same write.
  abstract select(id: string, owner: OwnerRef): Promise<void>;

  // The login and the default model on the member's configuration; the CLI's path on their person's
  // machine part (D179), in one transaction.
  abstract changeConfiguration(
    harnessId: string,
    owner: OwnerRef,
    userId: string,
    change: HarnessConfigurationChange,
  ): Promise<void>;

  // What the person's Runner found of the harness, their row made when they had none
  // (D179); only over a report it checked earlier, so that a report sent late never replaces a newer
  // one.
  abstract recordReport(
    harnessId: string,
    userId: string,
    input: HarnessReportInput,
  ): Promise<void>;

  // When the person last asked their Runner to check the harness (null: it could not be asked).
  abstract recordAsk(harnessId: string, userId: string, askedAt: Date | null): Promise<void>;

  abstract findModel(id: string): Promise<ModelRecord | null>;

  abstract changeModel(id: string, owner: OwnerRef, change: ModelChange): Promise<void>;

  // Creates a harness of the catalogue once; only its availability follows the code.
  abstract ensureHarness(defaults: HarnessDefaults): Promise<string>;

  abstract ensureModel(harnessId: string, model: ModelDefaults): Promise<void>;
}
