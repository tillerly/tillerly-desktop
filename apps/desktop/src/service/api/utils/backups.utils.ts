import { Injectable } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { chmod, cp, mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import {
  BACKUP_CLUSTER,
  BACKUPS_KEPT,
  CLUSTER_MODE,
  MIGRATIONS_FILE,
} from '../api-service.constants';
import type { ApiServicePaths } from '../api-service.interface';

// The copies of the cluster before a migration (D184): the cluster's folder and
// the migrations it had, copied with PostgreSQL stopped into <the application's folder>/backups/<when>,
// the last three kept; put back by copying both over the cluster — before a migration that failed is
// tried again (Try again), never to go back to an older version.
@Injectable()
export class BackupsUtils {
  // The copy, named by when it was taken; the older ones beyond the last three removed. Its path.
  async take(paths: ApiServicePaths, now: Date): Promise<string> {
    const backup = join(paths.backupsDir, this.nameOf(now));
    await mkdir(backup, { recursive: true, mode: 0o700 });
    await cp(paths.cluster, join(backup, BACKUP_CLUSTER), { recursive: true });
    await this.copyWhenThere(paths.migrationsFile, join(backup, MIGRATIONS_FILE));
    await this.keepLast(paths);
    return backup;
  }

  // The cluster and its migrations as they were when the copy was taken.
  async restore(paths: ApiServicePaths, backup: string): Promise<void> {
    await rm(paths.cluster, { recursive: true, force: true });
    await cp(join(backup, BACKUP_CLUSTER), paths.cluster, { recursive: true });
    await chmod(paths.cluster, CLUSTER_MODE);
    await rm(paths.migrationsFile, { force: true });
    await this.copyWhenThere(join(backup, MIGRATIONS_FILE), paths.migrationsFile);
  }

  // When, as the person reads it in their folder: `2026-12-05-101203-042`, local time to the
  // millisecond — two copies taken in the same second are two folders, never one merged over the
  // other —, sorting as they were taken.
  nameOf(now: Date): string {
    const two = (value: number): string => String(value).padStart(2, '0');
    return [
      now.getFullYear(),
      two(now.getMonth() + 1),
      two(now.getDate()),
      `${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`,
      String(now.getMilliseconds()).padStart(3, '0'),
    ].join('-');
  }

  // The names to remove so that the last ones are kept: they sort as they were taken.
  beyondKept(names: readonly string[]): string[] {
    return names
      .concat()
      .sort()
      .slice(0, Math.max(0, names.length - BACKUPS_KEPT));
  }

  // A cluster never migrated has no migrations.json: there is nothing to copy.
  private async copyWhenThere(from: string, to: string): Promise<void> {
    await Promise.all([from].filter((file) => existsSync(file)).map((file) => cp(file, to)));
  }

  private async keepLast(paths: ApiServicePaths): Promise<void> {
    const names = await readdir(paths.backupsDir);
    await Promise.all(
      this.beyondKept(names).map((name) =>
        rm(join(paths.backupsDir, name), { recursive: true, force: true }),
      ),
    );
  }
}
