import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { MachineFailure } from '../../bridge/bridge.types';
import type { ServiceReport } from '../../service/service.types';
import {
  ICON_OF,
  OFFERED,
  PAUSE_OFFERED,
  PHASE_HERE,
  RUNNER_ACTIONS,
  WAITS_FOR_PAIRING,
  UPDATABLE,
  UPDATE_OFFERED,
} from '../runner-app.constants';
import type {
  AppFacts,
  AppIdentity,
  AppView,
  PairingNoticeRule,
  PhaseRule,
  ServicePhaseRule,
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
  private readonly phaseLines: Readonly<
    Record<
      `${boolean}`,
      (phase: AppPhase, name: string, host: string | null, sessions: AppView['sessions']) => string
    >
  > = {
    true: (_phase, _name, _host, sessions) => this.words.pausedLine(sessions.length),
    false: (phase, name, host) => this.words.phaseLine(phase, name, host),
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

  // The phase said of the Runner's: as it is with another control plane; with this machine's own API,
  // the machine's (D205) — a failure first, until the Runner answers or Try again.
  private readonly phasesSaid: Readonly<
    Record<`${boolean}`, (phase: AppPhase, facts: AppFacts) => AppPhase>
  > = {
    false: (phase) => phase,
    true: (phase, facts) => (facts.readiness === 'failed' ? 'failed' : PHASE_HERE[phase]),
  };

  constructor(
    private readonly words: AppWordsUtils,
    private readonly optional: OptionalUtils,
  ) {}

  viewOf(facts: AppFacts, identity: AppIdentity): AppView {
    const runner = this.runnerPhaseOf(facts);
    const phase = this.phasesSaid[`${facts.here}`](runner, facts);
    const controlPlane =
      facts.status?.controlPlane ?? facts.service?.controlPlane ?? facts.controlPlane;
    const update = facts.update;
    const offered = OFFERED[phase]
      .filter((action) => !facts.here || !RUNNER_ACTIONS.has(action))
      .concat(
        this.optional.itemsWhen<OfferedAction>(UPDATABLE[phase], UPDATE_OFFERED[update.phase]),
      );
    const name = facts.status?.name ?? identity.name;
    const host =
      this.optional
        .listOf(controlPlane)
        .map((url) => new URL(url).host)
        .at(0) ?? null;
    const version = facts.status?.version ?? identity.version;
    const sessions = facts.status?.sessions ?? [];
    const paused = facts.paused === true && phase === 'online';
    const why = this.whyOf(facts, phase);
    return {
      phase,
      lines: this.linesOf(phase, name, host, version, sessions, update, paused, why),
      why,
      waitsForPairing: WAITS_FOR_PAIRING.has(phase),
      icon: this.icons[`${paused}`](phase),
      busy: facts.busy !== null,
      name,
      controlPlane,
      host,
      here: facts.here,
      pairsItself: this.pairsItself(facts, runner),
      version,
      sessions,
      update,
      offered,
      pauseOffered: Array.from<PauseAction>(PAUSE_OFFERED[`${facts.paused}`]).concat(
        this.optional.itemsWhen<PauseAction>(facts.paused !== null && sessions.length > 0, [
          'stop_now',
        ]),
      ),
      pairing: facts.status?.pairing ?? null,
      failure: facts.failure,
      machine: {
        installed: facts.service?.installed ?? false,
        dataDir: facts.service?.dataDir ?? identity.dataDir,
        pairedAt: facts.service?.pairedAt ?? null,
        pairingForgotten: facts.service?.pairingForgotten ?? false,
        logs:
          this.optional
            .listOf(facts.service)
            .filter((service) => service.installed)
            .map((service) => service.logs)
            .at(0) ?? null,
        asksAgain: this.asksAgain(facts),
      },
      variables: facts.service?.variables ?? [],
      mutes: { muted: facts.mutes.muted, problem: facts.mutes.problem },
      asking: facts.status?.asking.at(0) ?? null,
      confirmed: facts.status?.confirmed ?? [],
      signIn: {
        signedIn: facts.signIn.signedIn,
        keeping: facts.signIn.keeping,
        approval: facts.signIn.approval,
        notice: this.notices.find((rule) => rule.holds(facts.signIn, phase))?.notice ?? null,
        otherMachine: facts.signIn.otherMachine,
        reason: facts.signIn.reason,
      },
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
    return phase === 'failed'
      ? {
          kind: this.whys.find((rule) => rule.holds(facts))?.kind ?? 'silent',
          reason: facts.signIn.reason,
        }
      : null;
  }

  // The state's lines, once for the menu and the window.
  private linesOf(
    phase: AppPhase,
    name: string,
    host: string | null,
    version: string,
    sessions: AppView['sessions'],
    update: AppView['update'],
    paused: boolean,
    why: MachineFailure | null,
  ): StateLines {
    return {
      phase: this.phaseLines[`${paused}`](phase, name, host, sessions),
      where:
        this.optional
          .listOf(host)
          .map((known) => this.words.whereLine(known, version))
          .at(0) ?? null,
      sessions:
        this.optional
          .itemsWhen(sessions.length > 0, [sessions])
          .map((running) => this.words.sessionsLine(running))
          .at(0) ?? null,
      why:
        this.optional
          .listOf(why)
          .map((failure) => this.words.whyLine(failure))
          .at(0) ?? null,
      update: this.words.updateLine(update),
    };
  }

  private servicePhaseOf(service: ServiceReport | null): AppPhase {
    return (
      this.servicePhases.find((rule) => service !== null && rule.holds(service))?.phase ??
      'connecting'
    );
  }
}
