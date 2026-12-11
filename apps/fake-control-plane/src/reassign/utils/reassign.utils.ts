import type { FakeMember } from '../../world/world.interface';
import { REASSIGNS_ANY } from '../reassign.constants';

// Who may reassign a piece of work — a plan, a Builder ticket —: its owner, and an organization's
// admin.
export class ReassignUtils {
  reassignable(ownerId: string, reader: FakeMember): boolean {
    return ownerId === reader.id || (REASSIGNS_ANY.get(reader.role) ?? false);
  }
}
