import { Injectable } from '@nestjs/common';
import { chmod, mkdir, rm } from 'node:fs/promises';
import { connect } from 'node:net';
import { dirname } from 'node:path';
import { assertNoRefusal } from '../../common/assert';
import type { DomainError } from '../../common/domain-error';
import { CONTROL_DIR_MODE, CONTROL_SOCKET_MODE } from '../control.constants';
import { ControlSocketTaken } from '../control.errors';

// The control socket's file (D157): its folder its user's only, a socket a Runner before this one
// left removed before it listens — never one a Runner still answers on, which keeps it —, its own
// made its user's only, and removed when it stops.
@Injectable()
export class ControlSocketUtils {
  async prepare(path: string): Promise<void> {
    await mkdir(dirname(path), { recursive: true, mode: CONTROL_DIR_MODE });
    await chmod(dirname(path), CONTROL_DIR_MODE);
    assertNoRefusal(this.refusalOf(await this.answered(path), path));
    await rm(path, { force: true });
  }

  // Whether something answers on the socket: a Runner that runs. A file nobody listens on refuses.
  answered(path: string): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = connect(path);
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => resolve(false));
    });
  }

  private refusalOf(taken: boolean, path: string): DomainError | null {
    return taken ? new ControlSocketTaken(path) : null;
  }

  secure(path: string): Promise<void> {
    return chmod(path, CONTROL_SOCKET_MODE);
  }

  remove(path: string): Promise<void> {
    return rm(path, { force: true });
  }
}
