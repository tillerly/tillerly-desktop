import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { PersonInTenant } from '../world/world.interface';

// A session the dashboard asked for: who asked, in which tenant, which actor runs it and on
// what — a project, a plan, a ticket —, and the words of its prompt.
export interface SessionStart {
  asker: PersonInTenant;
  actorType: ActorType;
  projectId: string | null;
  planId: string | null;
  ticketKey: string | null;
  prompt: string;
  // The harness its job names: the example's (Claude Code) unless a test of the fake names another —
  // the script harness of the Runner's tests (/_control/jobs).
  harnessKey?: string;
}
