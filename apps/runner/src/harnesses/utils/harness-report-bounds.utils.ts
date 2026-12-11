import { Injectable } from '@nestjs/common';
import { TextUtils } from '../../common/utils/text.utils';
import {
  REPORT_NAME_MAX_CHARS,
  REPORT_SERVERS_MAX,
  REPORT_TEXT_MAX_CHARS,
  USAGE_WINDOWS_MAX,
} from '../../protocol/harnesses/harnesses.constants';
import type {
  HarnessReport,
  HarnessServer,
  HarnessUsageReport,
} from '../../protocol/harnesses/harnesses.types';

// What the Runner reports of a harness, within the bounds the API parses it with: a CLI's
// output is as long as it likes, and one field over its bound would refuse the whole report. A text
// is cut; a server whose name is over its bound is not one the API could name, and is left out.
@Injectable()
export class HarnessReportBoundsUtils {
  constructor(private readonly text: TextUtils) {}

  report(report: HarnessReport): HarnessReport {
    return {
      ...report,
      binaryPath: this.optional(report.binaryPath, REPORT_TEXT_MAX_CHARS),
      version: this.optional(report.version, REPORT_NAME_MAX_CHARS),
      message: this.text.cut(report.message, REPORT_TEXT_MAX_CHARS),
      servers: report.servers === null ? null : this.servers(report.servers),
    };
  }

  reading(reading: HarnessUsageReport['reading']): HarnessUsageReport['reading'] {
    return reading.outcome === 'error'
      ? { ...reading, message: this.text.cut(reading.message, REPORT_TEXT_MAX_CHARS) }
      : {
          ...reading,
          windows: reading.windows.slice(0, USAGE_WINDOWS_MAX).map((window) => ({
            ...window,
            label: this.text.cut(window.label, REPORT_NAME_MAX_CHARS),
            resets: this.optional(window.resets, REPORT_NAME_MAX_CHARS),
          })),
          details: this.optional(reading.details, REPORT_TEXT_MAX_CHARS),
        };
  }

  private servers(servers: HarnessServer[]): HarnessServer[] {
    return servers
      .filter(({ name }) => name.length <= REPORT_NAME_MAX_CHARS)
      .slice(0, REPORT_SERVERS_MAX);
  }

  private optional(text: string | null, max: number): string | null {
    return text === null ? null : this.text.cut(text, max);
  }
}
