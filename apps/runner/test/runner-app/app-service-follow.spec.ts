import type { RunnerConfig } from '../../src/config/config.interface';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { describe, expect, test } from 'vitest';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { AppServiceFollowService } from '../../src/runner-app/app-service-follow.service';
import type { AppOptions } from '../../src/runner-app/runner-app.types';
import { ServiceReportService } from '../../src/runner-app/service-report.service';
import { ServiceFollowUtils } from '../../src/runner-app/utils/service-follow.utils';
import type { ServiceReport } from '../../src/service/service.types';
import { CliInMemory, SocketInMemory } from './app-fakes';
import { reportOf, statusOf } from './app-fixtures';

// Tillerly Desktop moved: at its start, its service installed and not running is written again
// with the binary the application has now; a running one keeps its sessions.

// The service as the application finds it at its start.
type Found = 'running' | 'stoppedUntilStart' | 'failing' | 'none';

const FOUND: Record<Found, ServiceReport> = {
  running: reportOf(true, true, true),
  stoppedUntilStart: reportOf(true, false, true),
  failing: {
    installed: true,
    enabled: true,
    running: false,
    logs: '/Users/bea/Library/Logs/tillerly-runner.log',
    dataDir: '/Users/bea/.tillerly',
    variables: [],
    paired: true,
    controlPlane: 'https://tillerly.acme.example',
    pairedAt: '2026-10-24T09:00:00.000Z',
  },
  none: reportOf(false, false, false),
};

const OPTIONS: AppOptions = {
  url: null,
  login: false,
  packaged: true,
  node: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
  script: '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle/main.js',
  updateFeed: null,
  dashboardServer: null,
  link: null,
};

// The application's own version; its Runner tells its own on the socket.
const CONFIG = { version: '0.4.0' } as RunnerConfig;

const followed = async (
  found: Found,
  packaged: boolean,
  runnerVersion: string | null = null,
): Promise<string[][]> => {
  const cli = new CliInMemory();
  cli.report = FOUND[found];
  const socket = new SocketInMemory();
  const reports = new ServiceReportService(cli, socket, new JsonUtils(), new CoalesceUtils());
  const options: AppOptions = {
    url: OPTIONS.url,
    login: OPTIONS.login,
    packaged,
    node: OPTIONS.node,
    script: OPTIONS.script,
    updateFeed: OPTIONS.updateFeed,
    dashboardServer: OPTIONS.dashboardServer,
    link: OPTIONS.link,
  };
  const follow = new AppServiceFollowService(
    reports,
    cli,
    socket,
    new ServiceFollowUtils(),
    new ErrorUtils(),
    options,
    CONFIG,
  );
  follow.onApplicationBootstrap();
  await reports.refresh();
  new OptionalUtils().listOf(runnerVersion).forEach((version) =>
    socket.status.next({
      connection: statusOf('online').connection,
      controlPlane: statusOf('online').controlPlane,
      name: statusOf('online').name,
      version,
      pid: statusOf('online').pid,
      sessions: [],
      pairing: null,
      asking: [],
      confirmed: [],
    }),
  );
  await new Promise((resolve) => setImmediate(resolve));
  return cli.ran.map((command) => command.args);
};

describe('The service written again at the application’s start', () => {
  test('Given Tillerly Desktop installed and its service failing — the binary it ran moved —, when it starts, then service env writes it again with the binary it has now', async () => {
    expect(await followed('failing', true)).toEqual([['service', 'env']]);
  });

  test('Given a service stopped until start, when the application starts, then it is written again too, service env leaving it stopped', async () => {
    expect(await followed('stoppedUntilStart', true)).toEqual([['service', 'env']]);
  });

  test('Given a service that runs, when the application starts, then nothing is written: its sessions go on', async () => {
    expect(await followed('running', true)).toEqual([]);
  });

  test('Given no service, when the application starts, then nothing is written', async () => {
    expect(await followed('none', true)).toEqual([]);
  });

  test('Given the application started by tillerly-runner app, when it starts, then nothing is written: the command names its Runner', async () => {
    expect(await followed('failing', false)).toEqual([]);
  });

  test('Given Tillerly Desktop updated to 0.4.0 and its service still running the Runner 0.3.0, when it starts, then the service is restarted once on the new binary', async () => {
    expect(await followed('running', true, '0.3.0')).toEqual([['service', 'restart']]);
  });

  test('Given the service’s Runner at the application’s version, when it starts, then nothing is restarted', async () => {
    expect(await followed('running', true, '0.4.0')).toEqual([]);
  });

  test('Given the application started by tillerly-runner app and a Runner of another version, when it starts, then nothing is restarted', async () => {
    expect(await followed('running', false, '0.3.0')).toEqual([]);
  });
});
