import {
  PAIRING_CODE_PARAM,
  RUNNER_SETTINGS_PATH,
} from '@tillerly/contracts/runners/runners.constants';

// The paths of Settings › Runner, which its pages declare: the Runner's own and a worktree's, and
// the parameter the link a Runner prints fills the code with — the API builds that link (D75).
//
// The path of Settings › Runner, and the parameter the link a Runner prints fills the code with: the
// API builds that link from both (D75). The router (app/) declares the same pattern.
export const RUNNER_PATH = RUNNER_SETTINGS_PATH;
export const CODE_PARAM = PAIRING_CODE_PARAM;

// A worktree chosen on Settings › Runner, shown in the detail pane.
export const RUNNER_WORKTREE_ROUTE = `${RUNNER_PATH}/worktrees/:id`;

export const worktreePath = (id: string): string => `${RUNNER_PATH}/worktrees/${id}`;
