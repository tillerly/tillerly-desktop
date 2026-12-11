import { Inject, Injectable } from '@nestjs/common';
import { Registry } from '../../common/registry';
import { LOGIN_ITEMS_LIST } from '../runner-app.constants';
import { RunnerAppPlatformUnsupported } from '../runner-app.errors';
import { LoginItems } from './login-items.port';

// The login items, by platform and by how the application runs: started by tillerly-runner app,
// launchd's on macOS and XDG's on Linux; installed, Electron's login item on macOS and the
// AppImage's entries on Linux; none on Windows.
@Injectable()
export class LoginItemsRegistry extends Registry<LoginItems> {
  constructor(@Inject(LOGIN_ITEMS_LIST) items: readonly LoginItems[]) {
    super(
      items,
      (item) => LoginItemsRegistry.keyOf(item.platform, item.packaged),
      (key) => new RunnerAppPlatformUnsupported(key),
    );
  }

  private static keyOf(platform: string, packaged: boolean): string {
    return `${platform}${packaged ? ' (installed)' : ''}`;
  }

  of(platform: NodeJS.Platform, packaged: boolean): LoginItems {
    return this.get(LoginItemsRegistry.keyOf(platform, packaged));
  }
}
