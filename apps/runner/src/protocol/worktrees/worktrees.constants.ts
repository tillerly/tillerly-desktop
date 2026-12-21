// Where a worktree of the Runner is (D84): a ticket's repository in its slot's folder
// (<repository>.tickets/slot-<n>/<ticket>, D86), one of the older layout before the slots' folders
// (<repository>.tickets/<ticket>), or a git worktree of the clone of the oldest layout
// (<repository>.auto-resolver/<ticket>).
export const WORKTREE_LAYOUTS = ['slot', 'tickets', 'auto_resolver'] as const;

// Why the state of a worktree was not read: a session runs in its slot's folder, or git could not say.
export const WORKTREE_UNREAD = ['session', 'git'] as const;
// The largest number of a slot's folder of <repository>.tickets (WorktreeFoldersUtils.slotOf, apps/runner).
export const MAX_SLOT_FOLDER = 99;

// A worktree's id: the first characters of the SHA-256 of its path, in hex. The Runner deletes only a
// worktree it listed, by this id: never a path the API names.
export const WORKTREE_ID_LENGTH = 16;
export const WORKTREE_ID = new RegExp(`^[0-9a-f]{${WORKTREE_ID_LENGTH}}$`);
export const WORKTREE_ID_RULE = `a worktree's id: ${WORKTREE_ID_LENGTH} hexadecimal digits`;

// What a listing of the Runner's worktrees holds at most: the ones past it are not sent.
export const MAX_LISTED_WORKTREES = 500;

// A branch as git names it, at most this long.
export const WORKTREE_BRANCH_MAX_CHARS = 255;

// Why the Runner could not list its worktrees, or delete one, in its words, cut to this length.
export const WORKTREE_FAILURE_MAX_CHARS = 500;
