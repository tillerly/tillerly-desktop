import { Injectable } from '@nestjs/common';
import type { MachineSettings } from '@tillerly/runner/protocol/machine-settings/machine-settings.types';
import { MACHINE_ACTIONS } from '../../../bridge/bridge.constants';
import type {
  DesktopMachine,
  DesktopMachineSettings,
  MachineAction,
  MachineConfirmed,
  MachinePairing,
} from '../../../bridge/bridge.types';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import type { AppView } from '../../runner-app.interface';
import { PAIRING_ACTIONS } from '../machine.constants';

// The application's view as the dashboard's page is told it (D206): facts, which the page puts into its
// own words. Nothing of a pairing with this machine's own API (D205); the variables by name, never a value.
@Injectable()
export class DesktopMachineUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // Its version is the application's, which carries what runs the sessions.
  machineOf(view: AppView, settings: MachineSettings | null, version: string): DesktopMachine {
    return {
      here: view.here,
      phase: view.phase,
      why: view.why,
      name: view.name,
      version,
      sessions: view.sessions.length,
      busy: view.busy,
      actions: this.actionsOf(view),
      pairing: this.pairingOf(view),
      failure: view.failure,
      installed: view.machine.installed,
      variables: view.variables,
      confirmed: view.confirmed.map((line): MachineConfirmed => ({
        id: line.id,
        variable: line.variable,
        command: line.command,
        confirmedAt: line.confirmedAt,
      })),
      asksAgain: view.machine.asksAgain,
      mutes: { muted: view.mutes.muted, problem: view.mutes.problem },
      settings: this.settingsOf(settings),
      keeping: view.signIn.keeping,
    };
  }

  // What the page may ask now, in the order of MACHINE_ACTIONS: what the phase offers of what runs the
  // sessions, the logs once there are some, and, with another's control plane, what its pairing offers.
  private actionsOf(view: AppView): MachineAction[] {
    const offered = new Set<string>(view.offered);
    const pairing = new Set<MachineAction>(
      this.optional.itemsWhen(!view.here, [this.pairingActionsOf(view)]).flat(),
    );
    return MACHINE_ACTIONS.filter(
      (action) =>
        offered.has(action) ||
        pairing.has(action) ||
        (action === 'show_logs' && view.machine.logs !== null),
    );
  }

  private pairingActionsOf(view: AppView): readonly MachineAction[] {
    const refused = view.signIn.notice === 'declined' || view.signIn.notice === 'refused';
    const mayPairAgain = view.machine.pairedAt !== null && !view.busy;
    return (PAIRING_ACTIONS[view.phase] ?? []).concat(
      this.optional.itemsWhen<MachineAction>(refused, ['approve_again']),
      this.optional.itemsWhen<MachineAction>(mayPairAgain, ['pair_again']),
    );
  }

  private pairingOf(view: AppView): MachinePairing {
    return {
      notice: view.here ? null : view.signIn.notice,
      code: view.here ? null : (view.pairing?.code ?? null),
      otherMachine: view.signIn.otherMachine,
      reason: view.signIn.reason,
    };
  }

  private settingsOf(settings: MachineSettings | null): DesktopMachineSettings | null {
    return (
      settings && {
        harnessPaths: settings.harnessPaths,
        caches: settings.caches,
        noRead: settings.noRead,
        linkAllow: settings.linkAllow,
      }
    );
  }
}
