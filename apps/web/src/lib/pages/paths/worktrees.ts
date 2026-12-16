// The paths of Settings › Worktrees (D84, D206), which its pages declare: the list's, and a worktree's
// chosen in it, shown in the detail pane.
export const WORKTREES_PATH = '/settings/worktrees';
export const WORKTREE_ROUTE = `${WORKTREES_PATH}/:id`;

export const worktreePath = (id: string): string => `${WORKTREES_PATH}/${id}`;
