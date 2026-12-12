import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ClaudeProjectServersUtils } from '../../src/harnesses/claude/utils/claude-project-servers.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';

// `ClaudeProjectServersUtils.namesAround`, on real folders: the servers of the `.mcp.json` of the
// session's folder and of one above it, each named once; none, and nothing thrown, for a file
// missing, not JSON, or without servers; a file the Runner cannot read refusing the session, never
// read as none (D165); the one above the real path of a folder reached through a symbolic link.
const servers = new ClaudeProjectServersUtils(new JsonUtils(), new FileFailureUtils());
const configOf = (...names: string[]) =>
  JSON.stringify({
    mcpServers: Object.fromEntries(names.map((name) => [name, { command: 'true' }])),
  });

describe('ClaudeProjectServersUtils.namesAround: the servers of the .mcp.json Claude Code would load', () => {
  let root: string;
  let worktree: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'atw-mcpjson-'));
    worktree = join(root, 'repo', 'worktree');
    await mkdir(worktree, { recursive: true });
  });

  afterEach(() => rm(root, { recursive: true, force: true }));

  test("Given a .mcp.json in the session's folder and another in a folder above it, when the names are read, then both files' servers are named, once each", async () => {
    await writeFile(join(worktree, '.mcp.json'), configOf('postgres', 'jira'));
    await writeFile(join(root, 'repo', '.mcp.json'), configOf('jira', 'sentry'));

    expect((await servers.namesAround(worktree)).sort()).toStrictEqual([
      'jira',
      'postgres',
      'sentry',
    ]);
  });

  test('Given no .mcp.json, one that is not JSON and one with no servers, when the names are read, then none is named and nothing is thrown', async () => {
    await writeFile(join(worktree, '.mcp.json'), '{ not json');
    await writeFile(join(root, 'repo', '.mcp.json'), JSON.stringify({ mcpServers: 'none' }));

    await expect(servers.namesAround(worktree)).resolves.toStrictEqual([]);
    await expect(servers.namesAround(join(root, 'missing'))).resolves.toStrictEqual([]);
  });

  test("Given a .mcp.json above the session's folder that the Runner cannot read, when the names are read, then the session is refused: Claude Code may read what the Runner could not, and its servers would load unturned-off", async () => {
    // given
    const file = join(root, 'repo', '.mcp.json');
    await writeFile(file, configOf('postgres'));
    await chmod(file, 0o000);

    // when
    const read = servers.namesAround(worktree);

    // then
    await expect(read).rejects.toMatchObject({ code: 'EACCES' });
  });

  test('Given a folder reached through a symbolic link, when the names are read, then the .mcp.json above its real path is read too, where Claude Code starts', async () => {
    const real = join(root, 'volume', 'projects', 'repo');
    await mkdir(real, { recursive: true });
    await writeFile(join(root, 'volume', '.mcp.json'), configOf('postgres'));
    await symlink(join(root, 'volume', 'projects'), join(root, 'projects'));

    expect(await servers.namesAround(join(root, 'projects', 'repo'))).toContain('postgres');
  });
});
