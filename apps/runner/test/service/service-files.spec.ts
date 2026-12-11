import { execFileSync } from 'node:child_process';
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { LaunchdPlistUtils } from '../../src/service/utils/launchd-plist.utils';
import { ServiceFileUtils } from '../../src/service/utils/service-file.utils';
import { SystemdUnitUtils } from '../../src/service/utils/systemd-unit.utils';
import type { ServiceUnit } from '../../src/service/service.interface';
import { API_SERVICE, RUNNER_SERVICES } from '../../src/service/service.constants';

// The service's own file on each system: what starts the Runner, and when again; the variables
// it records, whatever characters their values hold; the user's only.

const AWKWARD = 'a "quoted" path\\ with 100% of $HOME and <xml> & more';
const unit: ServiceUnit = {
  program: ['/opt/node/bin/node', '/opt/runner with space/main.js', '--service'],
  environment: { PATH: '/usr/bin:/bin', AWKWARD, MULTI: 'one\ntwo' },
};

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'atw-service-files-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("launchd's file (macOS)", () => {
  const plists = new LaunchdPlistUtils();
  const text = plists.render({
    label: 'tillerly.runner',
    unit,
    logs: '/tmp/r.log',
    installCommand: RUNNER_SERVICES.development.installCommand,
  });

  test('Given the service, when launchd reads its file, then it restarts the Runner only when it ends with an error, and sends its output to the log', () => {
    expect(text).toContain(
      '<key>KeepAlive</key>\n  <dict>\n    <key>SuccessfulExit</key>\n    <false/>',
    );
    expect(text).toContain('<key>RunAtLoad</key>\n  <true/>');
    expect(text).toContain('<key>StandardOutPath</key>\n  <string>/tmp/r.log</string>');
  });

  test("Given the API's service, when its file is written, then its header names the command that writes it again", () => {
    const api = plists.render({
      label: API_SERVICE.label,
      unit,
      logs: '/tmp/api.log',
      installCommand: API_SERVICE.installCommand,
    });

    expect(api).toContain(
      '<!-- Written by tillerly-runner api install: run it again to change it. -->',
    );
    expect(api).toContain('<key>Label</key>\n  <string>app.tillerly.desktop.api</string>');
  });

  test.runIf(process.platform === 'darwin')(
    'Given values XML would misread, when macOS reads the file back, then each argument and variable is what was written',
    async () => {
      const file = join(dir, 'runner.plist');
      await writeFile(file, text);

      const read = JSON.parse(
        execFileSync('plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' }),
      ) as { ProgramArguments: string[]; EnvironmentVariables: Record<string, string> };

      expect(read.ProgramArguments).toEqual(unit.program);
      expect(read.EnvironmentVariables).toEqual(unit.environment);
    },
  );
});

describe("systemd's unit (Linux)", () => {
  const units = new SystemdUnitUtils();
  const text = units.render(unit, RUNNER_SERVICES.development);

  test('Given the service, when systemd reads its unit, then it starts the Runner at login and restarts it only when it ends with an error', () => {
    expect(text).toContain('Restart=on-failure');
    expect(text).toContain('WantedBy=default.target');
    expect(text).toContain('Description=Tillerly Runner');
  });

  test("Given the API's service, when its unit is written, then it is described as the API and names its install command", () => {
    const api = units.render(unit, API_SERVICE);

    expect(api).toContain('Description=Tillerly API');
    expect(api).toContain('# Written by tillerly-runner api install: run it again to change it.');
  });

  test('Given arguments with spaces, %, $ and quotes, when the unit is written, then each is one quoted word systemd does not expand', () => {
    expect(text).toContain(
      'ExecStart="/opt/node/bin/node" "/opt/runner with space/main.js" "--service"',
    );
    expect(
      units.render(
        { program: ['/a%b$c"d'], environment: unit.environment },
        RUNNER_SERVICES.development,
      ),
    ).toContain('ExecStart="/a%%b$$c\\"d"');
  });

  test('Given a value with %, $, quotes and a backslash, when it is written, then % is doubled and $ is not — Environment= expands no variable', () => {
    expect(text).toContain(
      'Environment="AWKWARD=a \\"quoted\\" path\\\\ with 100%% of $HOME and <xml> & more"',
    );
  });

  test('Given values systemd would misread, when the unit is read back, then each variable is what was written', () => {
    expect(units.environmentOf(text)).toEqual(unit.environment);
  });

  test('Given a unit with no variable, when it is read back, then it states none', () => {
    expect(units.environmentOf('')).toEqual({});
  });
});

describe("The service's file on disk", () => {
  test("Given a file the user had made readable by others, when the service is written over it, then it is the user's only", async () => {
    const files = new ServiceFileUtils();
    const file = join(dir, 'nested', 'runner.service');
    await files.write(file, 'old');
    await chmod(file, 0o644);

    await files.write(file, 'new');

    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect(await readFile(file, 'utf8')).toBe('new');
  });

  test('Given a file, when it is removed twice, then the first removal says there was one and the second that there was none', async () => {
    const files = new ServiceFileUtils();
    const file = join(dir, 'runner.plist');
    await files.write(file, 'x');

    expect(await files.remove(file)).toBe(true);
    expect(await files.remove(file)).toBe(false);
    expect(files.read(file)).toBeNull();
  });
});
