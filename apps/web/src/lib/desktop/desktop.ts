import type {
  DesktopMachine,
  DesktopStart,
  DesktopUpdate,
  MachineAction,
  MachineChange,
  MachineMute,
} from '@tillerly/desktop/bridge/bridge.types';

// Tillerly Desktop, as the dashboard knows it (D180): the bridge its window exposes,
// window.tillerlyDesktop, read here alone — the person's machine followed, acted on and changed (D206),
// its update followed, downloaded and
// installed by a restart (D173), and this machine's API's start followed, tried again and its copy
// shown (D184). Its presence says the dashboard runs in the application; in a
// browser — development, the end-to-end specs, the super admin's — it is absent. The
// application declares the same
// (apps/desktop/src/app/ipc.constants.ts, runner-app.interface.ts).
export const DESKTOP_BRIDGE = 'tillerlyDesktop';

export interface TillerlyDesktopBridge {
  onMachine(listener: (machine: DesktopMachine) => void): () => void;
  actOnMachine(action: MachineAction): void;
  changeMachine(change: MachineChange): Promise<boolean>;
  muteNotification(change: MachineMute): void;
  forgetConfirmation(id: string): void;
  onUpdate(listener: (update: DesktopUpdate) => void): () => void;
  downloadUpdate(): void;
  restartToUpdate(): void;
  onStart(listener: (start: DesktopStart) => void): () => void;
  tryAgain(): void;
  showCopy(): void;
}

// No update: the state in a browser, which has no application to update.
export const NO_DESKTOP_UPDATE: DesktopUpdate = { phase: 'none', version: null, percent: null };

// This machine's API ready: the start in a browser, which has no API of its own to wait for, and the
// state before the application told any.
export const READY_START: DesktopStart = {
  phase: 'ready',
  failure: null,
  refusal: null,
  version: '',
};

// Where the dashboard runs: in Tillerly Desktop's window, or in a browser.
export type DashboardClient = 'desktop' | 'browser';

const bridgeOf = (): TillerlyDesktopBridge | undefined =>
  (window as Window & { [DESKTOP_BRIDGE]?: TillerlyDesktopBridge })[DESKTOP_BRIDGE];

export const clientOf = (): DashboardClient => (bridgeOf() === undefined ? 'browser' : 'desktop');

// The person's machine (D206): the listener told it now and at each change, until the call returned. In a
// browser, nothing is ever told.
export const followMachine = (listener: (machine: DesktopMachine) => void): (() => void) =>
  bridgeOf()?.onMachine(listener) ?? (() => undefined);

// What the application offers of the machine, asked by the person. Nothing in a browser.
export const actOnMachine = (action: MachineAction): void => {
  bridgeOf()?.actOnMachine(action);
};

// A change of the machine's settings: whether it was done. What opens the sandbox wider is confirmed in
// the application's own dialog; a browser changes nothing.
export const changeMachine = (change: MachineChange): Promise<boolean> =>
  bridgeOf()?.changeMachine(change) ?? Promise.resolve(false);

// A kind of notification muted, or shown again, on every machine of the person (D161).
export const muteNotification = (change: MachineMute): void => {
  bridgeOf()?.muteNotification(change);
};

// A command this machine confirmed, asked again from now on (D160).
export const forgetConfirmation = (id: string): void => {
  bridgeOf()?.forgetConfirmation(id);
};

// Its update: the listener told the state now and at each change, until the call returned. In
// a browser, nothing is ever told.
export const followUpdate = (listener: (update: DesktopUpdate) => void): (() => void) =>
  bridgeOf()?.onUpdate(listener) ?? (() => undefined);

// Download, or Try again: asked by the person. Nothing in a browser.
export const downloadUpdate = (): void => {
  bridgeOf()?.downloadUpdate();
};

// Restart to update: the application asks first while sessions run. Nothing in a browser.
export const restartToUpdate = (): void => {
  bridgeOf()?.restartToUpdate();
};

// This machine's API's start: the listener told the state now and at each change, until the
// call returned. In a browser, nothing is ever told.
export const followStart = (listener: (start: DesktopStart) => void): (() => void) =>
  bridgeOf()?.onStart(listener) ?? (() => undefined);

// Try again, once its start failed: the application starts its service again. Nothing in a
// browser.
export const tryAgainStart = (): void => {
  bridgeOf()?.tryAgain();
};

// Show the copy: the copy kept before the migration, in the system's file manager.
export const showStartCopy = (): void => {
  bridgeOf()?.showCopy();
};

// The scheme the application handles: a link's page handed to it, its token in the fragment.
export const OUTSIDE_LINK_SCHEME = 'tillerly';

export type OutsidePage = 'join' | 'password';

export const outsideLinkOf = (page: OutsidePage, token: string): string =>
  `${OUTSIDE_LINK_SCHEME}://${page}#${token}`;

// The hosted dashboard's build (deploy-web sets VITE_TILLERLY_HOSTED): a member opening a link of a
// mail there is handed to Tillerly Desktop. Development and the end-to-end specs build without it,
// and keep the forms.
export const HOSTED_BUILD = import.meta.env.VITE_TILLERLY_HOSTED === 'true';

// Whether a link's page hands the person to the application instead of its form: the hosted build,
// outside the application.
export const handsOffOf = (hosted: boolean, client: DashboardClient): boolean =>
  hosted && client === 'browser';

export const handsOff = (): boolean => handsOffOf(HOSTED_BUILD, clientOf());
