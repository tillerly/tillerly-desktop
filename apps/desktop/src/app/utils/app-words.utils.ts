import { Injectable } from '@nestjs/common';
import { createInstance, type TFunction } from 'i18next';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { RunnerSessionStatus } from '@tillerly/runner/protocol/control/control.types';
import type { AnotherMachine } from '../approval/approval.types';
import { APP_LANGUAGE, APP_NAMESPACE, APP_RESOURCES } from '../i18n/i18n.constants';
import '../i18n/i18n.interface';
import type { DesktopUpdate, DesktopUpdatePhase, MachineFailure } from '../../bridge/bridge.types';
import type { Notification } from '@tillerly/contracts/notifications/notifications.types';
import type { MachineChangePlan } from '../machine/machine.interface';
import type { AskedChangeKind } from '../machine/machine.types';
import type { NotificationWords, Question } from '../runner-app.interface';
import type { AppPhase, ConfirmedAction } from '../runner-app.types';

// The Runner app's words in its main process (D157): the menu's lines and the questions it asks, from
// the bundle its window reads too.
@Injectable()
export class AppWordsUtils {
  readonly t: TFunction<'app'>;

  // The sessions said with the keys of their tickets, when they have some.
  private readonly sessionLines: Readonly<
    Record<`${boolean}`, (counted: string, keys: readonly string[]) => string>
  > = {
    true: (counted, keys) => this.t('sessionsNamed', { sessions: counted, keys: keys.join(', ') }),
    false: (counted) => counted,
  };

  // What follows an action while sessions run: they fail, named by their tickets when they
  // have some; with none, nothing follows but Pair again…'s own detail.
  private readonly failures: Readonly<
    Record<`${boolean}`, (count: number, keys: readonly string[]) => string>
  > = {
    true: (count, keys) => this.t('confirm.failNamed', { count, keys: keys.join(', ') }),
    false: (count) => this.t('confirm.fail', { count }),
  };

  // The sessions line with the tenants of their work, when their jobs named some.
  private readonly tenantLines: Readonly<
    Record<`${boolean}`, (line: string, tenants: readonly string[]) => string>
  > = {
    true: (line, tenants) => this.t('sessionsIn', { sessions: line, tenants: tenants.join(', ') }),
    false: (line) => line,
  };

  // A notification's title with whose work it is, when it names its tenant.
  private readonly tenantTitles: Readonly<
    Record<`${boolean}`, (title: string, notification: Notification) => string>
  > = {
    true: (title, { tenant }) => this.t('notification.inTenant', { title, tenant: tenant?.name }),
    false: (title) => title,
  };

  private readonly pausedLines: Readonly<Record<`${boolean}`, (running: number) => string>> = {
    true: (count) => this.t('pause.finishing', { count }),
    false: () => this.t('pause.paused'),
  };

  // A notification's title names its ticket when it has one.
  private readonly notificationTitles: Readonly<
    Record<`${boolean}`, (notification: Notification) => string>
  > = {
    true: ({ kind, ticketKey }) => this.t(`notification.${kind}.titled`, { key: ticketKey ?? '' }),
    false: ({ kind, count }) => this.t(`notification.${kind}.untitled`, { count: count ?? 1 }),
  };

  // A moment as the person reads it: the day and the time, in the bundle's language.
  private readonly moment = new Intl.DateTimeFormat(APP_LANGUAGE, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  constructor(private readonly optional: OptionalUtils) {
    const i18n = createInstance();
    void i18n.init({
      lng: APP_LANGUAGE,
      ns: [APP_NAMESPACE],
      defaultNS: APP_NAMESPACE,
      resources: APP_RESOURCES,
      initAsync: false,
      interpolation: { escapeValue: false },
    });
    this.t = i18n.getFixedT(APP_LANGUAGE, APP_NAMESPACE);
  }

  phaseLine(phase: AppPhase, name: string, host: string | null): string {
    return this.t(`phase.${phase}`, { name, host: host ?? '' });
  }

  // The person's sessions paused (D204): how many finish, when some run.
  pausedLine(running: number): string {
    return this.pausedLines[`${running > 0}`](running);
  }

  // A notification as the system shows it: its kind's words, the ticket's key in the title, the
  // control plane's title — the item's words, its first question — as the body, else the kind's.
  notificationOf(notification: Notification): NotificationWords {
    return {
      title: this.tenantTitles[`${notification.tenant !== null}`](
        this.notificationTitles[`${notification.ticketKey !== null}`](notification),
        notification,
      ),
      body: notification.title ?? this.t(`notification.${notification.kind}.body`),
    };
  }

  whereLine(host: string, version: string): string {
    return this.t('where', { host, version });
  }

  sessionsLine(sessions: readonly RunnerSessionStatus[]): string {
    const keys = this.keysOf(sessions);
    const tenants = this.tenantsOf(sessions);
    return this.tenantLines[`${tenants.length > 0}`](
      this.sessionLines[`${keys.length > 0}`](this.t('sessions', { count: sessions.length }), keys),
      tenants,
    );
  }

  // Restart to update says its own: the sessions that stop in its title, Wait to cancel.
  questionOf(action: ConfirmedAction, sessions: readonly RunnerSessionStatus[]) {
    const keys = this.keysOf(sessions);
    const failing = this.failures[`${keys.length > 0}`](sessions.length, keys);
    const details: Readonly<Record<ConfirmedAction, string>> = {
      stop: failing,
      stop_now: this.t('confirm.stop_now.detail', { count: sessions.length }),
      restart: failing,
      update: '',
      pair_again: this.t('confirm.pair_again.detail'),
    };
    const cancel = this.t('confirm.cancel');
    const cancels: Readonly<Record<ConfirmedAction, string>> = {
      stop: cancel,
      stop_now: cancel,
      restart: cancel,
      update: this.t('confirm.update.cancel'),
      pair_again: cancel,
    };
    const question: Question = {
      title: this.t(`confirm.${action}.title`, { count: sessions.length }),
      detail: details[action],
      confirm: this.t(`confirm.${action}.button`),
      cancel: cancels[action],
    };
    return question;
  }

  // A change of the machine asked first (D206): what it changes, named whole, and what follows — the
  // sessions that fail too, when it restarts what runs them.
  questionOfChange(
    kind: AskedChangeKind,
    { subject, steps }: MachineChangePlan,
    sessions: readonly RunnerSessionStatus[],
  ): Question {
    const keys = this.keysOf(sessions);
    const restarts = steps.some((step) => step.kind === 'service') && sessions.length > 0;
    return {
      title: this.t(`change.${kind}.title`, { subject }),
      detail: [this.t(`change.${kind}.detail`)]
        .concat(
          this.optional.itemsWhen(restarts, [
            this.failures[`${keys.length > 0}`](sessions.length, keys),
          ]),
        )
        .join('\n\n'),
      confirm: this.t(`change.${kind}.button`),
      cancel: this.t('confirm.cancel'),
    };
  }

  // Why this machine can't run sessions (D205), for the tray: the page says it in its own words.
  whyLine({ kind, reason }: MachineFailure): string {
    return this.t(`why.${kind}`, { reason: reason ?? this.t('why.unanswered') });
  }

  // Tillerly Desktop's update in the banner's words, or nothing when none is newer.
  updateLine(update: DesktopUpdate): string | null {
    const lines: Readonly<Record<DesktopUpdatePhase, () => string | null>> = {
      none: () => null,
      available: () => this.t('update.available', { version: update.version ?? '' }),
      downloading: () =>
        this.t('update.downloading', {
          version: update.version ?? '',
          percent: update.percent ?? 0,
        }),
      ready: () => this.t('update.ready', { version: update.version ?? '' }),
      failed: () => this.t('update.failed'),
    };
    return lines[update.phase]();
  }

  // Whether the sessions of the person's other machine move here: that machine named, the
  // sessions that would stop, and when it was last seen.
  anotherMachineQuestion(another: AnotherMachine | null): Question {
    const said = this.optional
      .listOf(another)
      .map((machine) =>
        [
          this.t('confirm.another_machine.running', {
            count: machine.runningSessions,
            machine: machine.machine,
          }),
          this.seenLine(machine),
        ].join(' '),
      )
      .at(0);
    return {
      title: this.t('confirm.another_machine.title'),
      detail: said ?? this.t('confirm.another_machine.unknown'),
      confirm: this.t('confirm.another_machine.button'),
      cancel: this.t('confirm.another_machine.cancel'),
    };
  }

  // Whether the person downloads the Apple silicon version, the Intel one running translated (D233).
  translatedQuestion(): Question {
    return {
      title: this.t('confirm.translated.title'),
      detail: this.t('confirm.translated.detail'),
      confirm: this.t('confirm.translated.button'),
      cancel: this.t('confirm.translated.cancel'),
    };
  }

  private seenLine(machine: AnotherMachine): string {
    return (
      this.optional
        .listOf(machine.lastSeenAt)
        .map((seen) =>
          this.t('confirm.another_machine.seen', {
            machine: machine.machine,
            when: this.moment.format(new Date(seen)),
          }),
        )
        .at(0) ?? this.t('confirm.another_machine.neverSeen', { machine: machine.machine })
    );
  }

  private keysOf(sessions: readonly RunnerSessionStatus[]): string[] {
    return sessions.flatMap((session) => session.tickets);
  }

  // The tenants of the sessions' work, each once, in the order of the sessions.
  private tenantsOf(sessions: readonly RunnerSessionStatus[]): string[] {
    return Array.from(new Set(sessions.flatMap((session) => session.tenant ?? [])));
  }
}
