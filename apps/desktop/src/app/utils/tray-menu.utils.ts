import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { DesktopStartPhase } from '../../bridge/bridge.types';
import { START_OPENS_TILLERLY } from '../runner-app.constants';
import type { AppView, MenuItemSpec } from '../runner-app.interface';
import type { AppAction, OfferedAction, PauseAction } from '../runner-app.types';
import { AppWordsUtils } from './app-words.utils';

// The tray's menu (D157): the state, then the person's sessions paused, resumed or stopped (D204), the
// Runner's actions, then the dashboard's pages and this machine's settings, then Quit — a pure function of the
// view and of this machine's API's start, which the adapter turns into Electron's menu. A start that
// failed says so, its window closed or not, Open Tillerly opening it.
@Injectable()
export class TrayMenuUtils {
  constructor(
    private readonly words: AppWordsUtils,
    private readonly optional: OptionalUtils,
  ) {}

  itemsOf(view: AppView, start: DesktopStartPhase): MenuItemSpec[] {
    const t = this.words.t;
    const linked = view.controlPlane !== null;
    return [
      this.headerOf(view),
      [this.separator()],
      view.pauseOffered.map((action) => this.action(this.actionLabel(action), action, true)),
      // The logs have their own line below.
      view.offered
        .filter((action) => action !== 'show_logs')
        .map((action) => this.action(this.actionLabel(action), action, true)),
      this.optional.itemsWhen(view.screen === 'pairing', [
        this.action(t('menu.pair'), 'open_settings', true),
      ]),
      this.optional.itemsWhen(view.failure !== null, [this.text(t('menu.failed'))]),
      this.optional.itemsWhen(start === 'failed', [this.text(t('menu.startFailed'))]),
      [
        this.separator(),
        this.action(t('menu.openTillerly'), 'open_tillerly', linked || START_OPENS_TILLERLY[start]),
        this.submenu(
          t('menu.openDashboard'),
          [
            this.action(t('menu.runner'), 'open_runner', linked),
            this.action(t('menu.harness'), 'open_harness', linked),
            this.action(t('menu.policies'), 'open_policies', linked),
          ],
          linked,
        ),
        this.action(t('menu.settings'), 'open_settings', true),
        this.action(t('actions.show_logs'), 'show_logs', view.machine.logs !== null),
        this.separator(),
        this.action(t('menu.quit'), 'quit', true),
      ],
    ].flat();
  }

  // The state — why, once this machine failed (D205) —, where it is paired with its version, and the
  // sessions it runs.
  private headerOf(view: AppView): MenuItemSpec[] {
    return [view.lines.phase]
      .concat(
        this.optional.listOf(view.lines.why),
        this.optional.listOf(view.lines.where),
        this.optional.listOf(view.lines.sessions),
      )
      .map((line) => this.text(line));
  }

  // Each offered action's label.
  private actionLabel(action: OfferedAction | PauseAction): string {
    return this.words.t(`actions.${action}`);
  }

  private text(label: string): MenuItemSpec {
    return { kind: 'text', label, action: null, enabled: false, items: [] };
  }

  private action(label: string, action: AppAction, enabled: boolean): MenuItemSpec {
    return { kind: 'action', label, action, enabled, items: [] };
  }

  private submenu(label: string, items: MenuItemSpec[], enabled: boolean): MenuItemSpec {
    return { kind: 'submenu', label, action: null, enabled, items };
  }

  private separator(): MenuItemSpec {
    return { kind: 'separator', label: '', action: null, enabled: false, items: [] };
  }
}
