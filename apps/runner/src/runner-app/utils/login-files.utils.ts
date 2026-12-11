import { Injectable } from '@nestjs/common';
import { XML_ESCAPES } from '../../service/launchd/launchd.constants';
import {
  APP_COMMAND,
  APP_ICONS,
  APP_LOGIN_FLAG,
  APP_NAME,
  APPIMAGE_ICON_NAME,
  OUTSIDE_LINK_SCHEME,
  LOGIN_AGENT_LABEL,
  MAC_LAUNCHER_EXECUTABLE,
  MAC_LAUNCHER_ID,
} from '../runner-app.constants';
import type { DesktopEntry, LoginProgram } from '../runner-app.interface';
import { AppWordsUtils } from './app-words.utils';

// The files that start the Runner app: its launchd agent and its launcher on macOS, its
// desktop entries on Linux — each running tillerly-runner app with the Node and the path that ran it,
// the variables it records set.
@Injectable()
export class LoginFilesUtils {
  // The characters a desktop entry's quoted argument escapes with a backslash, and the field code it
  // doubles (the Desktop Entry Specification, "The Exec key").
  private readonly desktopEscapes = /["`$\\]/g;

  constructor(private readonly words: AppWordsUtils) {}

  agent(program: LoginProgram): string {
    const args = [program.node, program.script, APP_COMMAND, APP_LOGIN_FLAG];
    const environment = Object.entries(program.environment).flatMap(([name, value]) => [
      `    <key>${this.xml(name)}</key>`,
      `    ${this.string(value)}`,
    ]);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
      '<!-- Written by tillerly-runner app; tillerly-runner app uninstall removes it. -->',
      '<plist version="1.0">',
      '<dict>',
      '  <key>Label</key>',
      `  ${this.string(LOGIN_AGENT_LABEL)}`,
      '  <key>ProgramArguments</key>',
      '  <array>',
      args.map((part) => `    ${this.string(part)}`),
      '  </array>',
      '  <key>EnvironmentVariables</key>',
      '  <dict>',
      environment,
      '  </dict>',
      '  <key>RunAtLoad</key>',
      '  <true/>',
      '  <key>LimitLoadToSessionType</key>',
      '  <string>Aqua</string>',
      '  <key>ProcessType</key>',
      '  <string>Interactive</string>',
      '</dict>',
      '</plist>',
      '',
    ]
      .flat()
      .join('\n');
  }

  // The launcher's Info.plist: an application of the user's with the helm's icon, and no Dock icon of
  // its own — the app it starts has its icon in the menu bar.
  launcherInfo(version: string): string {
    const keys: [string, string][] = [
      ['CFBundleExecutable', MAC_LAUNCHER_EXECUTABLE],
      ['CFBundleIdentifier', MAC_LAUNCHER_ID],
      ['CFBundleName', this.words.t('launcher.name')],
      ['CFBundleDisplayName', this.words.t('launcher.name')],
      ['CFBundleIconFile', APP_ICONS.icns],
      ['CFBundlePackageType', 'APPL'],
      ['CFBundleShortVersionString', version],
    ];
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
      '<plist version="1.0">',
      '<dict>',
      keys.map(([key, value]) => `  <key>${key}</key>\n  ${this.string(value)}`),
      '  <key>LSUIElement</key>',
      '  <true/>',
      '</dict>',
      '</plist>',
      '',
    ]
      .flat()
      .join('\n');
  }

  // The launcher's executable: a shell script that sets the variables recorded and runs the app.
  launcherScript(program: LoginProgram): string {
    const exports = Object.entries(program.environment).map(
      ([name, value]) => `export ${name}=${this.shell(value)}`,
    );
    return [
      '#!/bin/sh',
      '# Written by tillerly-runner app; tillerly-runner app uninstall removes it.',
      exports,
      `exec ${[program.node, program.script, APP_COMMAND].map((part) => this.shell(part)).join(' ')}`,
      '',
    ]
      .flat()
      .join('\n');
  }

  desktopEntry(program: LoginProgram, entry: DesktopEntry): string {
    const variables = Object.entries(program.environment).map(([name, value]) =>
      this.desktop(`${name}=${value}`),
    );
    const exec = ['env']
      .concat(
        variables,
        [program.node, program.script].map((part) => this.desktop(part)),
      )
      .concat(entry.args)
      .join(' ');
    const autostart: Readonly<Record<`${boolean}`, string[]>> = {
      true: ['X-GNOME-Autostart-enabled=true', 'NoDisplay=true'],
      false: ['Categories=Development;'],
    };
    return [
      '[Desktop Entry]',
      '# Written by tillerly-runner app; tillerly-runner app uninstall removes it.',
      'Type=Application',
      `Name=${this.words.t('launcher.name')}`,
      `Comment=${this.words.t('launcher.comment')}`,
      `Exec=${exec}`,
      `Icon=${program.assetsDir}/${APP_ICONS.png}`,
      'Terminal=false',
      autostart[`${entry.autostart}`],
      '',
    ]
      .flat()
      .join('\n');
  }

  // An entry of Tillerly Desktop installed as an AppImage: the AppImage itself run — its folder
  // moves at each of its starts —, the icon the user's copy, named; the menu's takes tillerly:// links,
  // the autostart's starts it as at login.
  appImageEntry(appImage: string, entry: DesktopEntry): string {
    const kinds: Readonly<Record<`${boolean}`, string[]>> = {
      true: ['X-GNOME-Autostart-enabled=true', 'NoDisplay=true'],
      false: ['Categories=Development;', `MimeType=x-scheme-handler/${OUTSIDE_LINK_SCHEME};`],
    };
    return [
      '[Desktop Entry]',
      '# Written by Tillerly Desktop at each of its starts.',
      'Type=Application',
      `Name=${APP_NAME}`,
      `Exec=${[this.desktop(appImage)].concat(entry.args).join(' ')}`,
      `Icon=${APPIMAGE_ICON_NAME}`,
      'Terminal=false',
      kinds[`${entry.autostart}`],
      '',
    ]
      .flat()
      .join('\n');
  }

  private string(value: string): string {
    return `<string>${this.xml(value)}</string>`;
  }

  private xml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => XML_ESCAPES[character] ?? character);
  }

  // A word of sh, quoted whole: a quote inside closes, escapes and reopens it.
  private shell(value: string): string {
    return `'${value.replace(/'/g, `'\\''`)}'`;
  }

  // An argument of a desktop entry's Exec, quoted whole, with its field codes' % doubled; then its
  // backslashes doubled, since the entry's value is a string unescaped before Exec is split.
  private desktop(value: string): string {
    const quoted = `"${value.replace(this.desktopEscapes, (character) => `\\${character}`).replace(/%/g, '%%')}"`;
    return quoted.replace(/\\/g, '\\\\');
  }
}
