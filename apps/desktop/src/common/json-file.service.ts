import { Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { z } from 'zod';

// A small JSON file a process keeps its state in across its restarts. Read with its schema: a file
// missing, unreadable or of another shape is none. Written whole or not at all — a file beside it,
// renamed over it — readable by the user only, and the writes of one path one after the other.
@Injectable()
export class JsonFileService {
  private readonly writes = new Map<string, Promise<void>>();

  read<T extends z.ZodType>(path: string, schema: T): z.infer<T> | null {
    try {
      return schema.parse(JSON.parse(readFileSync(path, 'utf8')));
    } catch {
      return null;
    }
  }

  write<T>(path: string, value: T): Promise<void> {
    return this.after(path, () => this.replace(path, JSON.stringify(value)));
  }

  // The file removed, after the writes of its path asked before: none there is no failure.
  remove(path: string): Promise<void> {
    return this.after(path, () => rm(path, { force: true }));
  }

  // A change of a path, once the changes asked before it ended: one after the other, a failure of one
  // never stopping the next.
  private after(path: string, change: () => Promise<void>): Promise<void> {
    const changed = (this.writes.get(path) ?? Promise.resolve()).then(change);
    this.writes.set(
      path,
      changed.catch(() => undefined),
    );
    return changed;
  }

  private async replace(path: string, text: string): Promise<void> {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    const beside = `${path}.${process.pid}.tmp`;
    await writeFile(beside, text, { mode: 0o600 });
    await rename(beside, path);
  }
}
