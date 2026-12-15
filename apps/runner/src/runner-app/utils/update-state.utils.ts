import { Injectable } from '@nestjs/common';
import type { DesktopUpdate } from '../../protocol/desktop/bridge/bridge.types';
import { UPDATE_TRANSITIONS } from '../runner-app.constants';
import type { UpdaterEvent } from '../runner-app.types';

// An update's next state: the phase UPDATE_TRANSITIONS takes it to on a step — the same one
// when the step is not listed —, the version the step names or the one it had, and the share
// downloaded while it downloads.
@Injectable()
export class UpdateStateUtils {
  // What each step says of the version and of the share downloaded, beside the phase.
  private readonly said: Readonly<
    Record<UpdaterEvent['kind'], (state: DesktopUpdate, event: UpdaterEvent) => DesktopUpdate>
  > = {
    available: (state, event) => this.with(state, this.versionOf(event, state), null),
    none: (state) => this.with(state, state.version, null),
    download: (state) => this.with(state, state.version, 0),
    progress: (state, event) => this.with(state, state.version, this.percentOf(event)),
    downloaded: (state, event) => this.with(state, this.versionOf(event, state), 100),
    failed: (state) => this.with(state, state.version, null),
  };

  next(state: DesktopUpdate, event: UpdaterEvent): DesktopUpdate {
    const phase = UPDATE_TRANSITIONS[state.phase][event.kind];
    const moved = this.said[event.kind](state, event);
    return phase === undefined ? state : { phase, version: moved.version, percent: moved.percent };
  }

  private with(
    state: DesktopUpdate,
    version: string | null,
    percent: number | null,
  ): DesktopUpdate {
    return { phase: state.phase, version, percent };
  }

  private versionOf(event: UpdaterEvent, state: DesktopUpdate): string | null {
    return 'version' in event ? event.version : state.version;
  }

  private percentOf(event: UpdaterEvent): number | null {
    return 'percent' in event ? event.percent : null;
  }
}
