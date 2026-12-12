import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { LocalSecretsUtils } from '../../src/projects/utils/local-secrets.utils';
import { gitUtils } from '../common/runner-utils';

// `LocalSecretsUtils.of` on real clones, as their git says: none for a clone that ignores nothing;
// the ignored files of any name (`.env`, `config/local.yml`), never the tracked files nor the
// folders ignored whole (`node_modules/`, `target/`); the files of an ignored folder git lists one
// by one (npm workspaces) are no secrets; none for a folder that is no git repository; the clone's
// fsmonitor hook never run.
const secrets = new LocalSecretsUtils(gitUtils());
let base: string;
let repoPath: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-local-secrets-'));
  repoPath = join(base, 'checkout');
  await mkdir(repoPath, { recursive: true });
  execFileSync('git', ['init', '-q', repoPath]);
});

afterEach(() => rm(base, { recursive: true, force: true }));

// Files of the clone, by their path in it.
const files = (entries: Record<string, string>) =>
  Promise.all(
    Object.entries(entries).map(async ([path, text]) => {
      await mkdir(join(repoPath, path, '..'), { recursive: true });
      await writeFile(join(repoPath, path), text);
    }),
  );

describe('LocalSecretsUtils.of: the local secrets of a clone, as its git says', () => {
  test('Given a clone that ignores nothing, when its secrets are read, then it has none', async () => {
    expect(await secrets.of(repoPath)).toStrictEqual([]);
  });

  test('Given a clone whose git ignores local files of any name, when its secrets are read, then they are those files; its tracked files, and the folders it ignores whole (what it installs or builds), are not', async () => {
    await files({
      '.gitignore': '.env*\nnode_modules/\nconfig/local.yml\n*.properties.local\ntarget/\n',
      '.env': 'TOKEN=1',
      '.env.local': 'TOKEN=2',
      'config/local.yml': 'password: x',
      'config/app.yml': 'name: checkout',
      'src/main/application.properties.local': 'db.password=x',
      'node_modules/left-pad/index.js': 'module.exports = 1',
      'target/classes/App.class': 'bytes',
      'go.mod': 'module checkout',
    });

    expect((await secrets.of(repoPath)).sort()).toStrictEqual(
      ['.env', '.env.local', 'config/local.yml', 'src/main/application.properties.local'].map(
        (path) => join(repoPath, path),
      ),
    );
  });

  test('Given a clone whose git lists the files of an ignored folder one by one (npm workspaces), when its secrets are read, then those files are not secrets: they are what it installed', async () => {
    await files({
      '.gitignore': 'node_modules/\n.env\n',
      'node_modules/.package-lock.json': '{}',
      'node_modules/@acme/web/package.json': '{}',
      '.env': 'TOKEN=1',
      'apps/web/index.ts': '',
    });
    execFileSync('git', ['-C', repoPath, 'add', 'apps', '.gitignore']);

    expect(await secrets.of(repoPath)).toStrictEqual([join(repoPath, '.env')]);
  });

  test("Given a clone whose configuration names an fsmonitor hook, when its secrets are read, then the hook never runs: git is the Runner's (`git ls-files` runs it otherwise)", async () => {
    const ran = join(base, 'ran');
    const hook = join(base, 'fsmonitor.sh');
    await writeFile(hook, `#!/bin/sh\ntouch '${ran}'\nexit 1\n`);
    await chmod(hook, 0o755);
    execFileSync('git', ['-C', repoPath, 'config', 'core.fsmonitor', hook]);
    await files({ '.gitignore': '.env\n', '.env': 'TOKEN=1' });

    expect(await secrets.of(repoPath)).toStrictEqual([join(repoPath, '.env')]);
    expect(existsSync(ran)).toBe(false);
  });

  test('Given a folder that is no git repository, when its secrets are read, then it has none', async () => {
    const plain = join(base, 'plain');
    await mkdir(plain);

    expect(await secrets.of(plain)).toStrictEqual([]);
  });
});
