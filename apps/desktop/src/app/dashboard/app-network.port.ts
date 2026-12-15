// The main process's network (D180): Electron's net.fetch — the system's proxies and certificates, as
// Chromium's — behind a port, so that what is forwarded, and what is kept of the answer, is tested
// without Electron.
export abstract class AppNetwork {
  abstract send(request: Request): Promise<Response>;
}
