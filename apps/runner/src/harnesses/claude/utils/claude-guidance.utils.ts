import { Injectable } from '@nestjs/common';
import { constants } from 'node:fs';
import { lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  CLAUDE_REPOSITORY_SKILLS,
  CLAUDE_SKILL_FILE,
  CLAUDE_SKILLS_DIR,
} from '../claude.constants';
import type { ClaudeGuidanceInput, ClaudeRepositorySkill } from '../claude.interface';

// The copy of a session's skills, from its clones into the run's private folder (D176): each
// clone's `.claude/skills/<name>/SKILL.md`, nothing else — no manifest, no hooks, no `.mcp.json`, no
// file beside a skill —, so that the folder given by `--plugin-dir` holds no code a repository wrote.
// No link is followed: a `.claude`, a `skills`, a skill's folder or a SKILL.md that is a link is let
// be, and the file is opened with O_NOFOLLOW, so that nothing out of the clone is copied. Two clones
// with a skill of the same name: the first's is kept. Made again at each start of the session, and
// removed with the run's folder.
@Injectable()
export class ClaudeGuidanceUtils {
  // The names of the skills copied; none: no folder to give.
  async copy({ dir, clones }: ClaudeGuidanceInput): Promise<string[]> {
    await rm(dir, { recursive: true, force: true });
    const found = await Promise.all(clones.map((clone) => this.skillsOf(clone)));
    const kept = this.firstOfEachName(found.flat());
    await Promise.all(kept.map((skill) => this.write(dir, skill)));
    return kept.map((skill) => skill.name);
  }

  // A clone's skills, each a folder of its own holding a SKILL.md, none through a link.
  private async skillsOf(clone: string): Promise<ClaudeRepositorySkill[]> {
    // Each folder from the clone down to its skills: `.claude`, then `.claude/skills`.
    const chain = CLAUDE_REPOSITORY_SKILLS.reduce<string[]>(
      (paths, part) => paths.concat(join(paths.at(-1) ?? clone, part)),
      [],
    );
    const real = await Promise.all(chain.map((path) => this.isFolder(path)));
    const skillsDir = chain.at(-1) ?? clone;
    const entries = real.every(Boolean)
      ? await readdir(skillsDir, { withFileTypes: true }).catch(() => [])
      : [];
    const skills = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({ name: entry.name, file: join(skillsDir, entry.name, CLAUDE_SKILL_FILE) }));
    const files = await Promise.all(skills.map((skill) => this.isFile(skill.file)));
    return skills.filter((_skill, index) => files[index]);
  }

  private firstOfEachName(skills: readonly ClaudeRepositorySkill[]): ClaudeRepositorySkill[] {
    return skills.filter(
      (skill, index) => skills.findIndex((other) => other.name === skill.name) === index,
    );
  }

  private async write(dir: string, skill: ClaudeRepositorySkill): Promise<void> {
    const target = join(dir, CLAUDE_SKILLS_DIR, skill.name);
    const text = await readFile(skill.file, { flag: constants.O_RDONLY | constants.O_NOFOLLOW });
    await mkdir(target, { recursive: true, mode: 0o700 });
    await writeFile(join(target, CLAUDE_SKILL_FILE), text, { mode: 0o600 });
  }

  // lstat's word: a link is neither a folder nor a file.
  private isFolder(path: string): Promise<boolean> {
    return lstat(path).then(
      (stats) => stats.isDirectory(),
      () => false,
    );
  }

  private isFile(path: string): Promise<boolean> {
    return lstat(path).then(
      (stats) => stats.isFile(),
      () => false,
    );
  }
}
