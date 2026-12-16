import {
  PAIRING_CODE_PARAM,
  RUNNER_SETTINGS_PATH,
} from '@tillerly/contracts/runners/runners.constants';

// The path of Settings › This machine (D206), and the parameter the link a Runner prints fills the code with: the
// API builds that link from both (D75). The router (app/) declares the same pattern.
export const RUNNER_PATH = RUNNER_SETTINGS_PATH;
export const CODE_PARAM = PAIRING_CODE_PARAM;
