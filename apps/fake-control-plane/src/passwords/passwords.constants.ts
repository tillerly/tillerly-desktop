import { PASSWORD_RESET_CODE_REFUSED } from '@tillerly/contracts/password-resets/password-resets.constants';

// The open password link of the example, for the colleague: its token, as after the # of its URL.
export const EXAMPLE_PASSWORD_LINK_TOKEN = 'example-password-link-for-sam';

// A password link unknown or used (PasswordLinkNotOpen, 404).
export const PASSWORD_LINK_NOT_OPEN = {
  code: 'PASSWORD_LINK_NOT_OPEN',
  message: 'This link has expired or was already used. Ask for a new one.',
} as const;

// A reset's code wrong or used (PasswordResetCodeRefused, 400).
export const PASSWORD_RESET_REFUSED = {
  code: PASSWORD_RESET_CODE_REFUSED,
  message: 'This code is not right, or no longer valid: ask for a new one.',
} as const;
