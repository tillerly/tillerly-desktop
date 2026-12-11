import { Injectable } from '@nestjs/common';
import { DESKTOP_CLIENT_PREFIX } from '@tillerly/runner/protocol/desktop/desktop.constants';
import { desktopClientSchema } from '@tillerly/runner/protocol/desktop/desktop.validators';
import { DAY_MS } from '../../common/common.constants';
import { DESKTOP_SUPPORT_DAYS } from '../desktop-versions.constants';
import type { DesktopRelease } from '../desktop-versions.interface';

// The versions of Tillerly Desktop the API supports (D173): a version stays supported
// for DESKTOP_SUPPORT_DAYS after a newer one is released; the minimum is the oldest still supported,
// none while no version is released. A version is read as major.minor.patch, what follows a - or a +
// left out.
@Injectable()
export class DesktopVersionsUtils {
  // The version a `Tillerly-Client` names, or none: a request of a browser, or a header of another
  // shape, which the sign-in's schema refuses where it reads one.
  versionOf(client: string | undefined): string | null {
    const read = desktopClientSchema.safeParse(client);
    return read.success ? read.data.slice(DESKTOP_CLIENT_PREFIX.length) : null;
  }

  // The oldest version supported at `now`: the first, in the order of versions, whose next one was
  // released less than DESKTOP_SUPPORT_DAYS ago, or the last.
  minimumOf(releases: readonly DesktopRelease[], now: Date): string | null {
    const ordered = Array.from(releases).sort((a, b) => this.compare(a.version, b.version));
    const supported = ordered.find((_release, index) => {
      const next = ordered.at(index + 1);
      return next === undefined || now.getTime() - Date.parse(next.releasedAt) < this.supportMs();
    });
    return supported?.version ?? null;
  }

  isUnder(version: string, minimum: string | null): boolean {
    return minimum !== null && this.compare(version, minimum) < 0;
  }

  // Negative when a is older than b, positive when newer, 0 when the same.
  compare(a: string, b: string): number {
    const left = this.numbersOf(a);
    const right = this.numbersOf(b);
    return left.reduce(
      (order, part, index) => (order !== 0 ? order : part - (right[index] ?? 0)),
      0,
    );
  }

  private numbersOf(version: string): number[] {
    const core = version.split(/[-+]/)[0] ?? '';
    return [0, 1, 2].map((index) => Number(core.split('.')[index] ?? 0) || 0);
  }

  private supportMs(): number {
    return DESKTOP_SUPPORT_DAYS * DAY_MS;
  }
}
