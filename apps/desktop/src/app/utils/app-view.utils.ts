import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { MachineFailure } from '../../bridge/bridge.types';
import type { RunnerStatus } from '@tillerly/runner/protocol/control/control.types';
import type { ServiceReport } from '../../service/service.types';
import type { Readiness } from '../readiness/readiness.types';
import {
  ICON_OF,
  OFFERED,
  PAUSE_OFFERED,
  PHASE_HERE,
  PHASE_REPAIRING,
  RUNNER_ACTIONS,
  WAITS_FOR_PAIRING,
  UPDATABLE,
  UPDATE_OFFERED,
} from '../runner-app.constants';
import type {
  AppFacts,
  AppIdentity,
  AppView,
  ConfirmationsState,
  MachineView,
  PairingNoticeRule,
  PhaseRule,
  ServicePhaseRule,
  SignInView,
  StateFacts,
  StateLines,
  WhyRule,
} from '../runner-app.interface';
import type { AppPhase, OfferedAction, PauseAction, TrayIcon } from '../runner-app.types';
import { AppWordsUtils } from './app-words.utils';

// What the Runner app shows (D157), from what it knows: a pure function, so the menu and
// the window say one state, and a test reads it without Electron.
@Injectable()
export class AppViewUtils {
  // What the service says when no Runner tells its state on its socket: the first rule that holds.
  private readonly servicePhases: readonly ServicePhaseRule[] = [
    { holds: (service) => !service.paired, phase: 'not_paired' },
    { holds: (service) => !service.installed || !service.enabled, phase: 'stopped' },
  ];

  // What the app says before its command under way: a pairing whose Runner is online is starting —
  // the app stops that Runner and installs the service next —, never back to asking for a code.
  private readonly overrides: readonly PhaseRule[] = [
    {
      holds: (facts) => facts.busy === 'pairing' && facts.status?.connection === 'online',
      phase: 'starting',
    },
  ];

  // The line This machine's pairing says, the first rule that holds: not signed in, the approval
  // waits; the person's No; a refusal; a pairing under way.
  private readonly notices: readonly PairingNoticeRule[] = [
    { holds: (signIn) => !signIn.signedIn, notice: 'sign_in' },
    { holds: (signIn) => signIn.approval === 'declined', notice: 'declined' },
    { holds: (signIn) => signIn.approval === 'refused', notice: 'refused' },
    { holds: (_signIn, phase) => phase === 'pairing', notice: 'pairing' },
  ];

  // The tray's mark: struck while the person's sessions are paused (D204), as while the Runner is
  // stopped.
  private readonly icons: Readonly<Record<`${boolean}`, (phase: AppPhase) => TrayIcon>> = {
    true: () => 'stopped',
    false: (phase) => ICON_OF[phase],
  };

  // The state's line: where the Runner is, or, online, that the person paused their sessions (D204)
  // and how many finish.
  private readonly phaseLines: Readonly<Record<`${boolean}`, (state: StateFacts) => string>> = {
    true: (state) => this.words.pausedLine(state.sessions.length),
    false: (state) => this.words.phaseLine(state.phase, state.name, state.host),
  };

  // Why this machine can't run sessions (D205), the first rule that holds: its API refused its pairing,
  // a command that failed, a Runner that ends as it starts; else one that does not answer.
  private readonly whys: readonly WhyRule[] = [
    { holds: (facts) => facts.signIn.approval === 'refused', kind: 'refused' },
    { holds: (facts) => facts.failure !== null, kind: 'command' },
    {
      holds: (facts) => facts.service?.installed === true && !facts.service.running,
      kind: 'ends',
    },
  ];

  // The phase said with this machine's own API (D205), by where its readiness is: a failure first, until
  // the Runner answers or Try again; a Runner to run getting ready — again, once it is repaired.
  private readonly phasesHere: Readonly<Record<Readiness, (phase: AppPhase) => AppPhase>> = {
    getting_ready: (phase) => PHASE_HERE[phase],
    ready: (phase) => PHASE_HERE[phase],
    repairing: (phase) => PHASE_REPAIRING[phase],
    failed: () => 'failed',
  };

  // The phase said of the Runner's: as it is with another control plane; with this machine's own API,
  // the machine's (D205).
  private readonly phasesSaid: Readonly<
    Record<`${boolean}`, (phase: AppPhase, facts: AppFacts) => AppPhase>
  > = {
    false: (phase) => phase,
    true: (phase, facts) => this.phasesHere[facts.readiness](phase),
  };

  constructor(
    private readonly words: AppWordsUtils,
    private readonly optional: OptionalUtils,
  ) {}

  viewOf(facts: AppFacts, identity: AppIdentity): AppView {
    const state = this.stateOf(facts, identity);
    const confirmations = this.confirmationsOf(facts.status);
    return {
      phase: state.phase,
      lines: this.linesOf(state),
      why: state.why,
      waitsForPairing: WAITS_FOR_PAIRING.has(state.phase),
      icon: this.icons[`${state.paused}`](state.phase),
      busy: facts.busy !== null,
      name: state.name,
      controlPlane: state.controlPlane,
      host: state.host,
      here: facts.here,
      pairsItself: this.pairsItself(facts, state.runner),
      version: state.version,
      sessions: state.sessions,
      update: state.update,
      offered: this.offeredOf(facts, state.phase),
      pauseOffered: this.pauseOfferedOf(facts.paused, state.sessions.length),
      pairing: this.pairingOf(facts.status),
      failure: facts.failure,
      machine: this.machineOf(facts, identity),
      variables: this.variablesOf(facts.service),
      mutes: { muted: facts.mutes.muted, problem: facts.mutes.problem },
      asking: confirmations.asking,
      confirmationsWaiting: confirmations.waiting,
      confirmed: confirmations.confirmed,
      signIn: this.signInOf(facts, state.phase),
    };
  }

  // The state the lines and the mark are said from: the Runner's phase and the one said, its name, host
  // and version — the Runner's own, else what the app knows —, the sessions it runs, the pause, why it
  // failed.
  private stateOf(facts: AppFacts, identity: AppIdentity): StateFacts {
    const runner = this.runnerPhaseOf(facts);
    const phase = this.phasesSaid[`${facts.here}`](runner, facts);
    const controlPlane = this.controlPlaneOf(facts);
    const sessions = facts.status?.sessions ?? [];
    return {
      phase,
      runner,
      name: facts.status?.name ?? identity.name,
      controlPlane,
      host: this.hostOf(controlPlane),
      version: facts.status?.version ?? identity.version,
      sessions,
      update: facts.update,
      paused: facts.paused === true && phase === 'online',
      why: this.whyOf(facts, phase),
    };
  }

  // Its control plane: what the Runner says, else its service's pairing, else the app's.
  private controlPlaneOf(facts: AppFacts): string | null {
    return facts.status?.controlPlane ?? facts.service?.controlPlane ?? facts.controlPlane;
  }

  private hostOf(controlPlane: string | null): string | null {
    if (controlPlane === null) {
      return null;
    }
    return new URL(controlPlane).host;
  }

  // What the phase offers — none of a Runner to run with this machine's own API (D205) —, then the update
  // when no command runs.
  private offeredOf(facts: AppFacts, phase: AppPhase): OfferedAction[] {
    return OFFERED[phase]
      .filter((action) => !facts.here || !RUNNER_ACTIONS.has(action))
      .concat(
        this.optional.itemsWhen<OfferedAction>(
          UPDATABLE[phase],
          UPDATE_OFFERED[facts.update.phase],
        ),
      );
  }

  // Pause or Resume, once known, and Stop now while sessions run (D204).
  private pauseOfferedOf(paused: boolean | null, running: number): PauseAction[] {
    return Array.from<PauseAction>(PAUSE_OFFERED[`${paused}`]).concat(
      this.optional.itemsWhen<PauseAction>(paused !== null && running > 0, ['stop_now']),
    );
  }

  private pairingOf(status: RunnerStatus | null): AppView['pairing'] {
    return status?.pairing ?? null;
  }

  private variablesOf(service: ServiceReport | null): string[] {
    return service?.variables ?? [];
  }

  // The jobs waiting for their machine's confirmation, and the lines it confirmed: none with no Runner on
  // its socket.
  private confirmationsOf(status: RunnerStatus | null): ConfirmationsState {
    if (status === null) {
      return { asking: null, waiting: 0, confirmed: [] };
    }
    return {
      asking: status.asking.at(0) ?? null,
      waiting: status.asking.length,
      confirmed: status.confirmed,
    };
  }

  // This machine as its service's report says it; before the report is read, nothing installed nor paired,
  // in the app's own data folder.
  private machineOf(facts: AppFacts, identity: AppIdentity): MachineView {
    const service = facts.service;
    if (service === null) {
      return {
        installed: false,
        dataDir: identity.dataDir,
        pairedAt: null,
        pairingForgotten: false,
        logs: null,
        logsNotOpened: facts.logsNotOpened,
        asksAgain: false,
      };
    }
    return {
      installed: service.installed,
      dataDir: service.dataDir,
      pairedAt: service.pairedAt,
      pairingForgotten: service.pairingForgotten,
      logs: this.logsOf(service),
      logsNotOpened: facts.logsNotOpened,
      asksAgain: this.asksAgain(facts),
    };
  }

  // Where its service's logs are, once it is installed.
  private logsOf(service: ServiceReport): string | null {
    if (!service.installed) {
      return null;
    }
    return service.logs;
  }

  private signInOf(facts: AppFacts, phase: AppPhase): SignInView {
    return {
      signedIn: facts.signIn.signedIn,
      keeping: facts.signIn.keeping,
      approval: facts.signIn.approval,
      notice: this.notices.find((rule) => rule.holds(facts.signIn, phase))?.notice ?? null,
      otherMachine: facts.signIn.otherMachine,
      reason: facts.signIn.reason,
    };
  }

  // A pairing done first, the app's command under way, then what the Runner tells, then its service; a
  // service not read yet, or enabled with no Runner on its socket yet, is connecting.
  private runnerPhaseOf(facts: AppFacts): AppPhase {
    return (
      this.overrides.find((rule) => rule.holds(facts))?.phase ??
      facts.busy ??
      facts.status?.connection ??
      this.servicePhaseOf(facts.service)
    );
  }

  // Whether the application pairs this machine by itself (D180): not paired, its control plane known,
  // no command under way and no No said to the 409 — and no pairing forgotten in its data folder, a
  // revoked machine's, unless the control plane is this machine's own API, where nobody revokes (D205).
  // A service installed says nothing: an installation removed leaves it behind.
  private pairsItself(facts: AppFacts, runner: AppPhase): boolean {
    return (
      runner === 'not_paired' &&
      facts.controlPlane !== null &&
      (facts.here || facts.service?.pairingForgotten !== true) &&
      facts.signIn.approval !== 'declined'
    );
  }

  // Whether what this machine had confirmed is asked again (D160): paired again since, nothing
  // confirmed under the new pairing.
  private asksAgain(facts: AppFacts): boolean {
    return (
      facts.service?.paired === true &&
      facts.service.pairingForgotten &&
      facts.status?.confirmed.length === 0
    );
  }

  private whyOf(facts: AppFacts, phase: AppPhase): MachineFailure | null {
    if (phase !== 'failed') {
      return null;
    }
    return {
      kind: this.whys.find((rule) => rule.holds(facts))?.kind ?? 'silent',
      reason: facts.signIn.reason,
    };
  }

  // The state's lines, once for the menu and the window.
  private linesOf(state: StateFacts): StateLines {
    return {
      phase: this.phaseLines[`${state.paused}`](state),
      where: this.whereOf(state),
      sessions: this.sessionsOf(state),
      why: this.whyLineOf(state.why),
      update: this.words.updateLine(state.update),
    };
  }

  // Where it is paired, with its version, once its control plane is known.
  private whereOf(state: StateFacts): string | null {
    if (state.host === null) {
      return null;
    }
    return this.words.whereLine(state.host, state.version);
  }

  // The sessions it runs, while it runs some.
  private sessionsOf(state: StateFacts): string | null {
    if (state.sessions.length === 0) {
      return null;
    }
    return this.words.sessionsLine(state.sessions);
  }

  private whyLineOf(why: MachineFailure | null): string | null {
    if (why === null) {
      return null;
    }
    return this.words.whyLine(why);
  }

  private servicePhaseOf(service: ServiceReport | null): AppPhase {
    return (
      this.servicePhases.find((rule) => service !== null && rule.holds(service))?.phase ??
      'connecting'
    );
  }
}
