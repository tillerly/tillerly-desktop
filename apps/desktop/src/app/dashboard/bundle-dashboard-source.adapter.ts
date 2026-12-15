import { Inject, Injectable } from '@nestjs/common';
import { readFile, stat } from 'node:fs/promises';
import { DASHBOARD_ROOT } from '../runner-app.constants';
import { DashboardSource } from './dashboard-source.port';
import { DashboardFilesUtils } from './utils/dashboard-files.utils';

// The dashboard built into the application: its files read from the bundle's folder
// (bundle/dashboard), index.html for any path that is no file of it.
@Injectable()
export class BundleDashboardSource extends DashboardSource {
  constructor(
    private readonly files: DashboardFilesUtils,
    @Inject(DASHBOARD_ROOT) private readonly root: string,
  ) {
    super();
  }

  async page(url: URL): Promise<Response> {
    const named = this.files.fileOf(this.root, url.pathname);
    const file = (await this.isFile(named)) ? named : this.files.indexOf(this.root);
    return new Response(new Uint8Array(await readFile(file)), {
      headers: { 'content-type': this.files.contentTypeOf(file) },
    });
  }

  private async isFile(path: string): Promise<boolean> {
    try {
      return (await stat(path)).isFile();
    } catch {
      return false;
    }
  }
}
