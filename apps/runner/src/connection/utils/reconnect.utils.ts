import { Injectable } from '@nestjs/common';
import { RECONNECT_DELAYS_MS } from '../connection.constants';

// How long the Runner waits before it connects again, after this many failures in a row.
@Injectable()
export class ReconnectUtils {
  delayAfter(failures: number): number {
    const last = RECONNECT_DELAYS_MS.length - 1;
    return RECONNECT_DELAYS_MS[Math.min(Math.max(failures - 1, 0), last)] ?? 0;
  }
}
