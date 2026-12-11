import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { BuiltinPromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import type {
  PlatformOrganizationRegistry,
  PlatformOrganizationSummary,
} from '@tillerly/contracts/platform/platform.types';
import { ezraInvitation, hankInvitation } from './invitations';

// The platform of the tests, as the control panel reads it (D114, D116), typed by the contract.
// Imported by the tests only.

export const acmeSummary: PlatformOrganizationSummary = {
  id: 'org-acme',
  name: 'Acme',
  createdAt: '2026-10-01T09:00:00.000Z',
  admins: 1,
  members: 3,
  teams: 2,
  openInvitations: 2,
};

// A new organization: nobody in it yet, its first admin still to invite.
export const globexSummary: PlatformOrganizationSummary = {
  id: 'org-globex',
  name: 'Globex Logistics',
  createdAt: '2026-10-28T15:30:00.000Z',
  admins: 0,
  members: 0,
  teams: 0,
  openInvitations: 0,
};

// Acme's registry: Ada its admin, Bea a member, Dan an admin deactivated; Development and Lending;
// Ezra invited by Ada, Hank by the platform.
export const acmeRegistry: PlatformOrganizationRegistry = {
  id: 'org-acme',
  name: 'Acme',
  createdAt: '2026-10-01T09:00:00.000Z',
  people: [
    { id: 'member-ada', name: 'Ada', email: 'ada@acme.com', role: 'admin', deactivated: false },
    { id: 'member-bea', name: 'Bea', email: 'bea@acme.com', role: 'member', deactivated: false },
    { id: 'member-dan', name: 'Dan', email: 'dan@acme.com', role: 'admin', deactivated: true },
  ],
  teams: [
    { id: 'team-dev', name: 'Development', members: 2 },
    { id: 'team-lending', name: 'Lending', members: 0 },
  ],
  invitations: [ezraInvitation, hankInvitation],
};

export const globexRegistry: PlatformOrganizationRegistry = {
  id: 'org-globex',
  name: 'Globex Logistics',
  createdAt: '2026-10-28T15:30:00.000Z',
  people: [],
  teams: [],
  invitations: [],
};

// A built-in block of the Prompt Studio's library, as the control panel reads it: the fields that
// differ, the rest the platform's.
const builtinBlock = (
  id: string,
  name: string,
  actors: ActorType[],
  position: number,
): BuiltinPromptBlockView => ({
  id,
  name,
  description: `What ${name} asks of the agent.`,
  actors,
  text: `## ${name}\n\nThe instructions of ${name}, in {{repoName}}.\n`,
  position,
  updatedAt: '2026-11-26T09:00:00.000Z',
});

// Three built-in blocks in their order: one for every actor, one for the Resolver, one for the Triage
// and the Planner.
export const roleBlock = builtinBlock(
  'role-and-objective',
  'Role and objective',
  ['triage', 'resolver', 'planner', 'publisher'],
  0,
);

export const testingBlock = builtinBlock('testing', 'Testing', ['resolver'], 1);

export const scopeBlock = builtinBlock('scope', 'Scope', ['triage', 'planner'], 2);

// A registry with other open invitations, every field written: one revoked, one made.
export const registryWithInvitations = (
  registry: PlatformOrganizationRegistry,
  invitations: PlatformOrganizationRegistry['invitations'],
): PlatformOrganizationRegistry => ({
  id: registry.id,
  name: registry.name,
  createdAt: registry.createdAt,
  people: registry.people,
  teams: registry.teams,
  invitations,
});
