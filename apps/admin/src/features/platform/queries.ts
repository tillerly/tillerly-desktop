import { useMutation, useQuery } from '@tanstack/react-query';
import { copyText } from '@tillerly/ui/lib/clipboard/clipboard';
import { useWrite } from '@/lib/query/use-write';
import {
  memberPasswordLink,
  createBuiltinBlock,
  createOrganization,
  deleteBuiltinBlock,
  getOrganizationRegistry,
  inviteIntoOrganization,
  listBuiltinBlocks,
  listOrganizations,
  platformInvitationLink,
  revokePlatformInvitation,
  updateBuiltinBlock,
} from './api';
import { platformKeys, PLATFORM_WRITES, PROMPT_BLOCK_WRITES } from './keys';
import type { BlockMove } from './prompt-blocks';

// The control panel's reads and writes: the organizations and one's registry, an invitation made,
// revoked or its link copied, a password link made, and the built-in prompt blocks made, changed,
// deleted and moved.
//
// Read when a page of the panel opens and after each of its writes, never polled: only a super
// admin changes them from here, and an organization's own changes are not the panel's to follow.
export const useOrganizations = () =>
  useQuery({ queryKey: platformKeys.organizations, queryFn: listOrganizations });

export const useOrganizationRegistry = (organizationId: string) =>
  useQuery({
    queryKey: platformKeys.registry(organizationId),
    queryFn: () => getOrganizationRegistry(organizationId),
  });

export const useCreateOrganization = () => useWrite(createOrganization, PLATFORM_WRITES);

export const useInviteIntoOrganization = () => useWrite(inviteIntoOrganization, PLATFORM_WRITES);

// The writes of one invitation of an organization, by its id: the row binds the organization, so
// they take an invitation's id as the members' own do.
export const useRevokePlatformInvitation = (organizationId: string) =>
  useWrite(
    (invitationId: string) => revokePlatformInvitation(organizationId, invitationId),
    PLATFORM_WRITES,
  );

// An invitation's link, read when it is copied (D43): never kept on the page, handed to the clipboard
// as it is read, within the click.
export const useCopyPlatformInvitationLink = (organizationId: string) =>
  useMutation({
    mutationFn: (invitationId: string) =>
      copyText(platformInvitationLink(organizationId, invitationId).then(({ url }) => url)),
  });

// The built-in blocks, in their order: read when the page opens and after each write, never
// polled — only a super admin changes them.
export const useBuiltinBlocks = () =>
  useQuery({ queryKey: platformKeys.promptBlocks, queryFn: listBuiltinBlocks });

export const useCreateBuiltinBlock = () => useWrite(createBuiltinBlock, PROMPT_BLOCK_WRITES);

export const useUpdateBuiltinBlock = () => useWrite(updateBuiltinBlock, PROMPT_BLOCK_WRITES);

export const useDeleteBuiltinBlock = () => useWrite(deleteBuiltinBlock, PROMPT_BLOCK_WRITES);

// A block moved past its neighbour (moveOf): the two positions swapped, one write each, the list read
// again after both — or after the first refused, whatever it left.
export const useMoveBuiltinBlock = () =>
  useWrite(
    (move: BlockMove) =>
      updateBuiltinBlock(move.moved).then(() => updateBuiltinBlock(move.neighbour)),
    PROMPT_BLOCK_WRITES,
    () => PROMPT_BLOCK_WRITES,
  );

// A person's password link, made when it is asked and shown once: nothing read on a
// page changes.
export const useMakePasswordLink = (organizationId: string) =>
  useMutation({ mutationFn: (memberId: string) => memberPasswordLink(organizationId, memberId) });
