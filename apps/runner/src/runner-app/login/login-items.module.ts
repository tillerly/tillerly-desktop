import { Module } from '@nestjs/common';
import { LOGIN_ITEMS_LIST } from '../runner-app.constants';
import { AppWordsUtils } from '../utils/app-words.utils';
import { LoginFilesUtils } from '../utils/login-files.utils';
import { LaunchdLoginItems } from './launchd-login-items.adapter';
import type { LoginItems } from './login-items.port';
import { LoginItemsRegistry } from './login-items.registry';
import { XdgLoginItems } from './xdg-login-items.adapter';

// The Runner app's login agent and launchers: written by the app at its start, removed by
// tillerly-runner app uninstall.
@Module({
  providers: [
    AppWordsUtils,
    LoginFilesUtils,
    LaunchdLoginItems,
    XdgLoginItems,
    {
      provide: LOGIN_ITEMS_LIST,
      useFactory: (launchd: LaunchdLoginItems, xdg: XdgLoginItems): LoginItems[] => [launchd, xdg],
      inject: [LaunchdLoginItems, XdgLoginItems],
    },
    LoginItemsRegistry,
  ],
  exports: [LoginItemsRegistry],
})
export class LoginItemsModule {}
