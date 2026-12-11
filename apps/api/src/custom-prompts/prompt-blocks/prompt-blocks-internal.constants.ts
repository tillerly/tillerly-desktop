// The unique indexes whose refusal says a block's name or a built-in block's id is taken
// (documents/persistence.md): the database's names, read by the Prisma repositories alone — never a
// contract (D177).
export const PROMPT_BLOCK_NAME_KEY = 'prompt_blocks_member_id_name_key';
export const BUILTIN_BLOCK_ID_KEY = 'builtin_prompt_blocks_pkey';
export const BUILTIN_BLOCK_NAME_KEY = 'builtin_prompt_blocks_name_key';
