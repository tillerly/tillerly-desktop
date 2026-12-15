import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  DesktopStart,
  StartFailure,
} from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { renderPage } from '@/test/render';
import { StartGate } from './StartGate';

// This machine's API's start on the dashboard: the screen in place of
// every page while it starts and once it failed — over a bridge the test holds, as dashboard-preload.ts
// gives it.

interface TestBridge {
  tell: (start: DesktopStart) => void;
  tryAgain: ReturnType<typeof vi.fn>;
  showCopy: ReturnType<typeof vi.fn>;
}

const aBridge = (): TestBridge => {
  const listeners = new Set<(start: DesktopStart) => void>();
  const bridge = {
    openThisMachine: vi.fn(),
    onUpdate: () => () => undefined,
    downloadUpdate: vi.fn(),
    restartToUpdate: vi.fn(),
    onStart: (listener: (start: DesktopStart) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tryAgain: vi.fn(),
    showCopy: vi.fn(),
  };
  Object.defineProperty(window, 'tillerlyDesktop', { value: bridge, configurable: true });
  return {
    tell: (start) => act(() => listeners.forEach((listener) => listener(start))),
    tryAgain: bridge.tryAgain,
    showCopy: bridge.showCopy,
  };
};

afterEach(() => {
  Reflect.deleteProperty(window, 'tillerlyDesktop');
});

const VERSION = '0.5.1';
const COPY = '/Users/ada/Library/Application Support/Tillerly/backups/2026-12-05-1012';
const REFUSED = "This machine's API did not sign you in: it answered 401 LOCAL_SECRET_REFUSED";
const FIRST_LINE = 'Migration 20261205000000_more failed: ERROR: column "x" does not exist';

const failed = (failure: StartFailure): DesktopStart => ({
  phase: 'failed',
  failure,
  refusal: null,
  version: VERSION,
});

const openGate = () => renderPage(<StartGate>{<h1>Work</h1>}</StartGate>);

describe('the start gate', () => {
  test('Given a browser, which has no application, when the dashboard opens, then its pages show at once', () => {
    openGate();

    expect(screen.getByRole('heading', { name: 'Work' })).toBeTruthy();
  });

  test('Given Tillerly Desktop before its API told anything, then nothing of the dashboard shows: Starting Tillerly…; told ready, the page shows', () => {
    const bridge = aBridge();
    openGate();

    expect(screen.getByRole('status').textContent).toContain('Starting Tillerly…');
    expect(
      screen.getByText('The first start prepares its database: this can take a minute.'),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull();

    bridge.tell({ phase: 'ready', failure: null, refusal: null, version: VERSION });
    expect(screen.getByRole('heading', { name: 'Work' })).toBeTruthy();
  });

  test('Given a migration that failed with a copy kept, then the failed start’s screen: the data safe, what failed, the copy with Show the copy, Try again; How opens the two steps', async () => {
    const user = userEvent.setup();
    const bridge = aBridge();
    openGate();
    bridge.tell(failed({ kind: 'migration', firstLine: FIRST_LINE, backup: COPY }));

    expect(
      screen.getByRole('heading', { name: 'Tillerly could not update its database' }),
    ).toBeTruthy();
    expect(
      screen.getByText('Your data is safe: a copy from before the update was kept.'),
    ).toBeTruthy();
    expect(screen.getByText(FIRST_LINE)).toBeTruthy();
    expect(screen.getByText(COPY)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Show the copy' }));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(bridge.showCopy).toHaveBeenCalledOnce();
    expect(bridge.tryAgain).toHaveBeenCalledOnce();

    expect(
      screen.queryByText('Install the version of Tillerly you had before this one.'),
    ).toBeNull();
    await user.click(screen.getByRole('button', { name: 'How' }));
    expect(
      screen.getByText('Install the version of Tillerly you had before this one.'),
    ).toBeTruthy();
  });

  test.each<[StartFailure['kind'], string]>([
    ['postgres', 'Tillerly could not start its database'],
    ['api', 'Tillerly could not start'],
  ])(
    'Given a start that failed as %s with no copy, then its title, what failed and Try again — no word of a copy, nor of going back',
    (kind, title) => {
      const bridge = aBridge();
      openGate();
      bridge.tell(failed({ kind, firstLine: 'FATAL: could not bind', backup: null }));

      expect(screen.getByRole('heading', { name: title })).toBeTruthy();
      expect(screen.getByText('FATAL: could not bind')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
      expect(screen.queryByText(/Your data is safe/)).toBeNull();
      expect(screen.queryByRole('button', { name: 'Show the copy' })).toBeNull();
      expect(screen.queryByText(/To go back/)).toBeNull();
    },
  );

  test('Given a failed start, when Copy the details is asked, then what failed, its line, the copy and the version are written, one a line', async () => {
    const user = userEvent.setup();
    const bridge = aBridge();
    openGate();
    bridge.tell(failed({ kind: 'migration', firstLine: FIRST_LINE, backup: COPY }));

    await user.click(screen.getByRole('button', { name: 'Copy the details' }));

    expect(await navigator.clipboard.readText()).toBe(
      [
        'What failed: migration',
        `First line: ${FIRST_LINE}`,
        `The copy: ${COPY}`,
        `Tillerly ${VERSION}`,
      ].join('\n'),
    );
  });

  test('Given a failed start, when Try again starts it again, then the screen says Tillerly starts', () => {
    const bridge = aBridge();
    openGate();
    bridge.tell(failed({ kind: 'migration', firstLine: FIRST_LINE, backup: COPY }));

    bridge.tell({ phase: 'starting', failure: null, refusal: null, version: VERSION });

    expect(screen.getByRole('status').textContent).toContain('Starting Tillerly…');
  });

  test('Given a start that waits for the system’s keychain, then the screen says so and how to unlock it, with no action to take; the keychain unlocked, it says Tillerly starts', () => {
    const bridge = aBridge();
    openGate();

    bridge.tell({ phase: 'waiting_keychain', failure: null, refusal: null, version: VERSION });

    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Waiting for your keychain');
    expect(status.textContent).toContain('signing in to your desktop usually does');
    expect(screen.queryByRole('button')).toBeNull();

    bridge.tell({ phase: 'starting', failure: null, refusal: null, version: VERSION });

    expect(screen.getByRole('status').textContent).toContain('Starting Tillerly…');
  });

  test('Given the local sign-in refused, then its own screen: its title, what failed — the refusal’s first line —, Try again and Copy the details, and nothing else; Try again asks the application', async () => {
    const user = userEvent.setup();
    const bridge = aBridge();
    openGate();
    bridge.tell({
      phase: 'sign_in_refused',
      failure: null,
      refusal: REFUSED,
      version: VERSION,
    });

    expect(
      screen.getByRole('heading', { name: 'Tillerly could not sign you in on this machine' }),
    ).toBeTruthy();
    expect(screen.getByText(REFUSED)).toBeTruthy();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Try again',
      'Copy the details',
    ]);
    expect(screen.queryByText(/Your data is safe/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(bridge.tryAgain).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Copy the details' }));
    expect(await navigator.clipboard.readText()).toBe(
      [
        'What failed: the sign-in on this machine',
        `First line: ${REFUSED}`,
        `Tillerly ${VERSION}`,
      ].join('\n'),
    );
  });
});
