import { Injectable } from '@nestjs/common';
import { SiteUrlUtils } from '../../common/utils/site-url.utils';
import type { WaitingTicket } from '../../work/work.interface';

// The tickets the answer listener reads, by the credential that reads them: their owner's (D31), on the
// site of their project's tracker, as its connector is found (TrackerSitesUtils.connectorFor). One that
// is missing, expired or refused fails every ticket of its group, and none of another.
@Injectable()
export class WaitingTicketsUtils {
  constructor(private readonly sites: SiteUrlUtils) {}

  // The tickets of each credential, in the order its first one comes.
  byCredential(waiting: readonly WaitingTicket[]): WaitingTicket[][] {
    const groups = new Map<string, WaitingTicket[]>();
    for (const each of waiting) {
      const credential = this.credentialOf(each);
      groups.set(credential, (groups.get(credential) ?? []).concat(each));
    }
    return Array.from(groups.values());
  }

  private credentialOf({ ticket, trackerSite: { tickets } }: WaitingTicket): string {
    return JSON.stringify([
      ticket.owner.memberId,
      tickets?.tracker ?? null,
      this.sites.keyOf(tickets?.url ?? null),
    ]);
  }
}
