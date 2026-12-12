// The control panel's reads (D116): the organizations, one organization's registry, and the built-in
// blocks of the Prompt Studio's library. A write of an organization changes the others (an
// invitation made changes the list's count of open invitations); a write of a block, the blocks alone.
const PLATFORM = ['platform'] as const;

const ORGANIZATIONS = [PLATFORM[0], 'organizations'] as const;

const PROMPT_BLOCKS = [PLATFORM[0], 'promptBlocks'] as const;

// The keys of the control panel's reads, all under `platform`, and what each kind of write reads
// again: every read for a write of an organization (`PLATFORM_WRITES`), the blocks alone for a
// write of a block (`PROMPT_BLOCK_WRITES`).
export const platformKeys = {
  all: PLATFORM,
  organizations: ORGANIZATIONS,
  registry: (organizationId: string) => [PLATFORM[0], ORGANIZATIONS[1], organizationId] as const,
  promptBlocks: PROMPT_BLOCKS,
};

// What every write of an organization changes: all of it.
export const PLATFORM_WRITES = [platformKeys.all] as const;

// What a write of a built-in block changes: the blocks, read again in their order.
export const PROMPT_BLOCK_WRITES = [platformKeys.promptBlocks] as const;
