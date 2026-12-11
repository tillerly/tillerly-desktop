import { Injectable } from '@nestjs/common';
import { NEW_BRANCH_PREFIXES, UNTYPED_BRANCH_PREFIX } from '../../work.constants';
import type { NewBranchInput } from '../../work-internal.interface';

// The ticket branch a ticket starts on when no existing branch was chosen at Start (D136): its prefix
// by its type, then the segment its tracker makes of its key — the key as it is with no
// tracker. One rule, read by the session's job, the claim that records it and Start's sentence.
@Injectable()
export class TicketBranchUtils {
  newBranchOf({ key, type, tracker }: NewBranchInput): string {
    const prefix = type === null ? UNTYPED_BRANCH_PREFIX : NEW_BRANCH_PREFIXES[type];
    return `${prefix}/${tracker?.branchSegmentOf(key) ?? key}`;
  }
}
