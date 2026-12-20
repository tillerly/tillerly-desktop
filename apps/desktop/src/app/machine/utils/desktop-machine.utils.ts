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
import { MachineLogsUtils } from '../../utils/machine-logs.utils';
import { PAIRING_ACTIONS } from '../machine.constants';

// The application's view as the dashboard's page is told it (D206): facts, which the page puts into its
// own words. Nothing of a pairing with this machine's own API (D205); the variables by name, never a value;
// the jobs waiting for its confirmation counted, its window opened again from the page (D220); the logs'
// command where they are no file, and why they did not open.
@Injectable()
export class DesktopMachineUtils {
  // What the page may ask beside what the phase and the pairing offer, by action: the logs once there is
  // a file of them, a Machine confirmation's window while a job asks (D220); nothing else.
  private readonly ownActions: Readonly<Record<MachineAction, (view: AppView) => boolean>> = {
    start: () => this.offeredElsewhere(),
    stop: () => this.offeredElsewhere(),
    restart: () => this.offeredElsewhere(),
    try_again: () => this.offeredElsewhere(),
    show_logs: (view) => this.logs.ofKind(view.machine.logs, 'file') !== null,
    pair: () => this.offeredElsewhere(),
    cancel_pairing: () => this.offeredElsewhere(),
    approve_again: () => this.offeredElsewhere(),
    pair_again: () => this.offeredElsewhere(),
    open_confirmation: (view) => view.confirmationsWaiting > 0,
  };

  // What the pairing offers, by whether the control plane is this machine's own API: nothing there, where
  // the application pairs by itself (D205); else what the phase and the approval offer.
  private readonly pairings: Readonly<
    Record<`${boolean}`, (view: AppView) => readonly MachineAction[]>
  > = {
    true: () => [],
    false: (view) => this.pairingActionsOf(view),
  };

  constructor(
    private readonly optional: OptionalUtils,
    private readonly logs: MachineLogsUtils,
  ) {}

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
      confirmationsWaiting: view.confirmationsWaiting,
      logs: {
        command: this.logs.ofKind(view.machine.logs, 'command'),
        notOpened: view.machine.logsNotOpened,
      },
      mutes: { muted: view.mutes.muted, problem: view.mutes.problem },
      settings: this.settingsOf(settings),
      keeping: view.signIn.keeping,
    };
  }

  // What the page may ask now, in the order of MACHINE_ACTIONS: what the phase offers of what runs the
  // sessions, with another's control plane what its pairing offers, and the page's own (ownActions).
  private actionsOf(view: AppView): MachineAction[] {
    const offered = new Set<string>(view.offered);
    const pairing = new Set<MachineAction>(this.pairings[`${view.here}`](view));
    return MACHINE_ACTIONS.filter(
      (action) => offered.has(action) || pairing.has(action) || this.ownActions[action](view),
    );
  }

  // An action the phase or the pairing offers, never the page by itself.
  private offeredElsewhere(): boolean {
    return false;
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
