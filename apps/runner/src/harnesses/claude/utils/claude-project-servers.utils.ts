import { Injectable } from '@nestjs/common';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, join, parse, resolve } from 'node:path';
import { FileFailureUtils } from '../../../common/utils/file-failure.utils';
import { JsonUtils } from '../../../common/utils/json.utils';
import { CLAUDE_PROJECT_MCP_FILE } from '../claude.constants';
import { projectMcpConfigSchema } from '../claude.validators';

// The servers of the .mcp.json files Claude Code reads for a session started in a folder: the
// folder's own and every folder's above it, up to the root, which it does not read (2.1.280). In
// print mode it loads them with no question, unless the settings name them in
// disabledMcpjsonServers — by name, it takes no pattern. A file missing names none, and so does one
// that is not JSON, which Claude Code cannot load either; a file there that the Runner cannot read
// refuses the session: Claude Code may read what the Runner could not, and would load
// its servers unturned-off.
@Injectable()
export class ClaudeProjectServersUtils {
  constructor(
    private readonly json: JsonUtils,
    private readonly failures: FileFailureUtils,
  ) {}

  // Claude Code starts from the real path of the folder (its process's cwd): a folder reached through
  // a symbolic link has other folders above it than its path says. Both are read; a folder that is not
  // there has no real path but its own.
  async namesAround(cwd: string): Promise<string[]> {
    const real = await realpath(cwd).catch((failure: unknown) =>
      this.failures.absentOr(failure, resolve(cwd)),
    );
    const folders = new Set(this.foldersUp(resolve(cwd)).concat(this.foldersUp(real)));
    const names = await Promise.all(Array.from(folders).map((folder) => this.namesIn(folder)));
    return Array.from(new Set(names.flat()));
  }

  private foldersUp(folder: string): string[] {
    return folder === parse(folder).root ? [] : [folder].concat(this.foldersUp(dirname(folder)));
  }

  private async namesIn(folder: string): Promise<string[]> {
    const text = await readFile(join(folder, CLAUDE_PROJECT_MCP_FILE), 'utf8').catch(
      (failure: unknown) => this.failures.absentOr<string | null>(failure, null),
    );
    const config = this.json.parseText({ text, schema: projectMcpConfigSchema });
    return Object.keys(config?.mcpServers ?? {});
  }
}
