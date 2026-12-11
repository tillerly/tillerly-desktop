// The characters of a secret a credential's summary shows: its last four, never more (D95).
export const HINT_LENGTH = 4;

// What stands for the rest of a secret in its hint, and for the whole of a secret as short as a hint
// (CredentialSecretUtils of the API): a secret of four characters or fewer shows none of them.
export const HINT_MASK = '••••';

// The hint of the example's credentials: the mask and the last four characters.
export const EXAMPLE_HINT = `${HINT_MASK}x7Qa`;
