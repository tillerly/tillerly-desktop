import { Injectable } from '@nestjs/common';
import { XML_ESCAPES } from '../launchd/launchd.constants';
import type { LaunchdJob } from '../service.interface';

// launchd's file of a service: its program started at login and whenever it ends with an error —
// not when it ends with 0, which a Runner not paired does, and the API's service after a failed
// start —, its output in one log.
@Injectable()
export class LaunchdPlistUtils {
  render({ label, unit, logs, installCommand }: LaunchdJob): string {
    const program = unit.program.map((part) => `    ${this.string(part)}`);
    const environment = Object.entries(unit.environment).flatMap(([name, value]) => [
      `    <key>${this.text(name)}</key>`,
      `    ${this.string(value)}`,
    ]);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
      `<!-- Written by ${this.text(installCommand)}: run it again to change it. -->`,
      '<plist version="1.0">',
      '<dict>',
      '  <key>Label</key>',
      `  ${this.string(label)}`,
      '  <key>ProgramArguments</key>',
      '  <array>',
    ]
      .concat(program, ['  </array>', '  <key>EnvironmentVariables</key>', '  <dict>'])
      .concat(environment, [
        '  </dict>',
        '  <key>RunAtLoad</key>',
        '  <true/>',
        '  <key>KeepAlive</key>',
        '  <dict>',
        '    <key>SuccessfulExit</key>',
        '    <false/>',
        '  </dict>',
        '  <key>StandardOutPath</key>',
        `  ${this.string(logs)}`,
        '  <key>StandardErrorPath</key>',
        `  ${this.string(logs)}`,
        '</dict>',
        '</plist>',
        '',
      ])
      .join('\n');
  }

  private string(value: string): string {
    return `<string>${this.text(value)}</string>`;
  }

  private text(value: string): string {
    return value.replace(/[&<>"']/g, (character) => XML_ESCAPES[character] ?? character);
  }
}
