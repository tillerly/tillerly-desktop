import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { LoginProgram } from '../../src/app/runner-app.interface';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { LoginFilesUtils } from '../../src/app/utils/login-files.utils';

// The files that start the Runner app: what each runs, its words quoted for what reads
// it.
const files = new LoginFilesUtils(new AppWordsUtils(new OptionalUtils()));
const PROGRAM: LoginProgram = {
  node: '/Users/bea/.nvm/versions/node/v22.12.0/bin/node',
  script: "/Users/bea/it's here/main.js",
  environment: { PATH: '/usr/bin:/bin', TILLERLY_DATA_DIR: '/Users/bea/.tillerly & co' },
  assetsDir: '/Users/bea/lib/node_modules/@tillerly/runner/bundle/assets',
};

describe('the Runner app’s login agent and launchers', () => {
  test('Given the application started from the repository, when its login agent is written, then it runs its main process with --login at login, its variables set and escaped, and is never kept alive', () => {
    const agent = files.agent(PROGRAM);

    expect(agent).toContain('<string>tillerly.runner-app</string>');
    expect(agent).toContain('<!-- Written by Tillerly Desktop at each of its starts. -->');
    expect(agent).toContain(
      `<string>/Users/bea/it&apos;s here/main.js</string>\n    <string>--login</string>`,
    );
    expect(agent).toContain('<string>/Users/bea/.tillerly &amp; co</string>');
    expect(agent).toContain('<key>RunAtLoad</key>');
    expect(agent).not.toContain('KeepAlive');
  });

  test('Given a path with a quote, when the launcher’s script is written, then sh reads every word whole', () => {
    expect(files.launcherScript(PROGRAM).split('\n')).toEqual([
      '#!/bin/sh',
      '# Written by Tillerly Desktop at each of its starts.',
      "export PATH='/usr/bin:/bin'",
      "export TILLERLY_DATA_DIR='/Users/bea/.tillerly & co'",
      "exec '/Users/bea/.nvm/versions/node/v22.12.0/bin/node' '/Users/bea/it'\\''s here/main.js'",
      '',
    ]);
  });

  test('Given Linux, when its autostart entry is written, then it runs the app at login with its variables, the helm as its icon', () => {
    const entry = files.desktopEntry(
      {
        node: '/usr/bin/node',
        script: '/opt/runner/$main%.js',
        environment: { LANG: 'en_GB.UTF-8' },
        assetsDir: '/opt/runner/assets',
      },
      { args: ['--login'], autostart: true },
    );

    expect(entry).toContain(
      'Exec=env "LANG=en_GB.UTF-8" "/usr/bin/node" "/opt/runner/\\\\$main%%.js" --login',
    );
    expect(entry).toContain('Icon=/opt/runner/assets/icon.png');
    expect(entry).toContain('X-GNOME-Autostart-enabled=true');
  });
});
