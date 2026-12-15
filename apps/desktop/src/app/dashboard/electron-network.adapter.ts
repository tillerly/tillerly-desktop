import { Injectable } from '@nestjs/common';
import { net } from 'electron';
import { AppNetwork } from './app-network.port';

// net.fetch of the main process: never through the application's own scheme — a request to the
// control plane or to Vite's server is an http one — and with no cookie of Electron's session, which
// the desktop sign-in never uses.
@Injectable()
export class ElectronNetwork extends AppNetwork {
  send(request: Request): Promise<Response> {
    return net.fetch(request, { bypassCustomProtocolHandlers: true });
  }
}
