import type {
  BuiltinPromptBlockView,
  CreateBuiltinBlockBody,
  UpdateBuiltinBlockBody,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import type {
  CreatedInvitationView,
  InvitationLinkView,
} from '@tillerly/contracts/invitations/invitations.types';
import type { PlatformInvitationBody } from '@tillerly/contracts/invitations/platform-invitations.types';
import type {
  CreateOrganizationBody,
  OrganizationView,
} from '@tillerly/contracts/organizations/organizations.types';
import type { PasswordLinkView } from '@tillerly/contracts/password-links/password-links.types';
import type {
  PlatformOrganizationRegistry,
  PlatformOrganizationSummary,
} from '@tillerly/contracts/platform/platform.types';
import { http } from '@/lib/http/client';

// The control panel's routes (D114, D116): a super admin signed in, at the dashboard's origin (D178),
// with the sign-in's cookie and no bearer — the platform's token answers on the server only.
const ORGANIZATIONS = '/platform/organizations';

const organizationOf = (organizationId: string): string => `${ORGANIZATIONS}/${organizationId}`;

const invitationOf = (organizationId: string, invitationId: string): string =>
  `${organizationOf(organizationId)}/invitations/${invitationId}`;

// One function per route of the control panel, typed by the API's contract: the organizations and a
// new one, an organization's registry, an invitation into it — its link, its revocation —, a
// password link for a person of it, and the built-in blocks of the Prompt Studio's library.
export const listOrganizations = () => http.get<PlatformOrganizationSummary[]>(ORGANIZATIONS);

export const createOrganization = (body: CreateOrganizationBody) =>
  http.post<OrganizationView>(ORGANIZATIONS, body);

export const getOrganizationRegistry = (organizationId: string) =>
  http.get<PlatformOrganizationRegistry>(organizationOf(organizationId));

export const inviteIntoOrganization = ({
  organizationId,
  body,
}: {
  organizationId: string;
  body: PlatformInvitationBody;
}) => http.post<CreatedInvitationView>(`${organizationOf(organizationId)}/invitations`, body);

// The link of an invitation the platform made (invitedBy null): the API refuses another's.
export const platformInvitationLink = (organizationId: string, invitationId: string) =>
  http.get<InvitationLinkView>(`${invitationOf(organizationId, invitationId)}/link`);

export const revokePlatformInvitation = (organizationId: string, invitationId: string) =>
  http.delete<void>(invitationOf(organizationId, invitationId));

// The built-in blocks of the Prompt Studio's library: every one in its order, a new one put last,
// one changed — its fields or its position, never its id —, one deleted.
const PROMPT_BLOCKS = '/platform/prompt-blocks';

const promptBlockOf = (id: string): string => `${PROMPT_BLOCKS}/${id}`;

export const listBuiltinBlocks = () => http.get<BuiltinPromptBlockView[]>(PROMPT_BLOCKS);

export const createBuiltinBlock = (body: CreateBuiltinBlockBody) =>
  http.post<BuiltinPromptBlockView>(PROMPT_BLOCKS, body);

export const updateBuiltinBlock = ({ id, body }: { id: string; body: UpdateBuiltinBlockBody }) =>
  http.patch<BuiltinPromptBlockView>(promptBlockOf(id), body);

export const deleteBuiltinBlock = (id: string) => http.delete<void>(promptBlockOf(id));

// A password link for a person of the organization still there, an admin or a member: shown once.
export const memberPasswordLink = (organizationId: string, memberId: string) =>
  http.post<PasswordLinkView>(
    `${organizationOf(organizationId)}/members/${memberId}/password-link`,
  );
