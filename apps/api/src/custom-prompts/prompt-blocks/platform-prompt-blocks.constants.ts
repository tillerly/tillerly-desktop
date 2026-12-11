// The longest id of a built-in block, in characters (builtin_prompt_blocks_id_format holds it in the
// database), and its shape: lowercase words of letters and digits joined by single hyphens. A super
// admin chooses it on the control panel (the platform's, never published).
export const BUILTIN_BLOCK_ID_MAX_LENGTH = 60;
export const BUILTIN_BLOCK_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
