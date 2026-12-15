import { act, fireEvent, screen } from '@testing-library/react';
import type { DesktopUpdate } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useMe } from '@/features/members';
import { apiUrl } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { UpdateBanner } from './UpdateBanner';
import { UpdateGate } from './UpdateGate';

// Tillerly Desktop's update on the dashboard (D173): the screen in place of every
// page once the API answers 426, and the banner a newer version shows — over a bridge the test holds.

// The bridge of the application's window, as dashboard-preload.ts gives it: the test tells the update.
interface TestBridge {
  tell: (update: DesktopUpdate) => void;
  downloadUpdate: ReturnType<typeof vi.fn>;
  restartToUpdate: ReturnType<typeof vi.fn>;
}

const aBridge = (): TestBridge => {
  const listeners = new Set<(update: DesktopUpdate) => void>();
  const bridge = {
    openThisMachine: vi.fn(),
    onUpdate: (listener: (update: DesktopUpdate) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    downloadUpdate: vi.fn(),
    restartToUpdate: vi.fn(),
  };
  Object.defineProperty(window, 'tillerlyDesktop', { value: bridge, configurable: true });
  return {
    tell: (update) => act(() => listeners.forEach((listener) => listener(update))),
    downloadUpdate: bridge.downloadUpdate,
    restartToUpdate: bridge.restartToUpdate,
  };
};

afterEach(() => {
  Reflect.deleteProperty(window, 'tillerlyDesktop');
});

// A page that reads who is asking, as every page of the frame does.
const Page = () => {
  const me = useMe();
  return <p>{me.data?.user.name ?? 'reading'}</p>;
};

const tooOld = () =>
  server.use(
    http.get(apiUrl('/me'), () =>
      HttpResponse.json(
        {
          code: 'UPDATE_REQUIRED',
          message: 'Tillerly Desktop 0.5.1 is no longer supported: update it to 0.9.0 or newer',
          version: '0.5.1',
          minimum: '0.9.0',
        },
        { status: 426 },
      ),
    ),
  );

describe('The screen of an update required', () => {
  test('Given the API answering 426, when a page reads it, then the screen takes its place, naming both versions; Update now downloads, and the application restarts once it is ready', async () => {
    tooOld();
    const bridge = aBridge();

    renderPage(
      <UpdateGate>
        <Page />
      </UpdateGate>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Update Tillerly to keep working' }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'This version (0.5.1) is no longer supported. Version 0.9.0 or newer is needed.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('reading')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Update now' }));
    expect(bridge.downloadUpdate).toHaveBeenCalledOnce();

    bridge.tell({ phase: 'downloading', version: '0.9.1', percent: 58 });
    expect(screen.getByRole('progressbar', { name: 'Downloading 0.9.1…' })).toBeTruthy();

    bridge.tell({ phase: 'ready', version: '0.9.1', percent: 100 });
    expect(screen.getByText('Tillerly restarts to finish the update.')).toBeTruthy();
    expect(bridge.restartToUpdate).toHaveBeenCalledOnce();
  });

  test('Given a download that failed, when the screen says it, then Try again downloads again', async () => {
    tooOld();
    const bridge = aBridge();
    renderPage(
      <UpdateGate>
        <Page />
      </UpdateGate>,
    );
    await screen.findByRole('heading', { name: 'Update Tillerly to keep working' });

    bridge.tell({ phase: 'failed', version: '0.9.1', percent: null });

    expect(screen.getByRole('alert').textContent).toBe('The download did not finish.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(bridge.downloadUpdate).toHaveBeenCalledOnce();
  });
});

describe('The banner of a newer version', () => {
  test('Given 0.9.1 available, when the frame shows, then the banner offers Download and Later; Later hides it until a newer one', () => {
    const bridge = aBridge();
    renderPage(<UpdateBanner />);

    bridge.tell({ phase: 'available', version: '0.9.1', percent: null });
    expect(screen.getByText('Tillerly 0.9.1 is available.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(bridge.downloadUpdate).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(screen.queryByText('Tillerly 0.9.1 is available.')).toBeNull();

    bridge.tell({ phase: 'available', version: '0.9.2', percent: null });
    expect(screen.getByText('Tillerly 0.9.2 is available.')).toBeTruthy();
  });

  test('Given the update downloaded, when the banner says it, then Restart to update asks the application', () => {
    const bridge = aBridge();
    renderPage(<UpdateBanner />);

    bridge.tell({ phase: 'ready', version: '0.9.1', percent: 100 });
    fireEvent.click(screen.getByRole('button', { name: 'Restart to update' }));

    expect(bridge.restartToUpdate).toHaveBeenCalledOnce();
  });

  test('Given the dashboard in a browser, when the frame shows, then there is no banner', () => {
    const { container } = renderPage(<UpdateBanner />);

    expect(container.textContent).toBe('');
  });
});
