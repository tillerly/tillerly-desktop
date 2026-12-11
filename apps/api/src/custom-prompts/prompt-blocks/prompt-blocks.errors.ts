import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RejectedError,
} from '../../common/domain-error';

// A block names a tool of the workflow MCP server its actors are given: it would restate the Core
// instructions, which alone say how a session uses them. The names are its payload, and its message
// names them too.
export class BlockRestatesTheCore extends RejectedError {
  readonly code = 'BLOCK_RESTATES_THE_CORE';

  constructor(readonly tools: readonly string[]) {
    super(
      `A block never restates the Core instructions: it names the workflow tools ${tools.map((name) => `\`${name}\``).join(', ')}.`,
    );
  }
}

// None of the member's custom blocks has the id — or, for a duplicate, no block of the origin named.
export class PromptBlockNotFound extends NotFoundError {
  readonly code = 'PROMPT_BLOCK_NOT_FOUND';

  constructor(id: string) {
    super(`You have no block ${id}.`);
  }
}

// A built-in block changed or deleted through the member's routes: it is the platform's.
export class BuiltinBlockReadOnly extends ForbiddenError {
  readonly code = 'BUILTIN_BLOCK_READ_ONLY';

  constructor(id: string) {
    super(`The block ${id} is built in: duplicate it to change your own copy.`);
  }
}

// The member has a custom block of this name already.
export class PromptBlockNameTaken extends ConflictError {
  readonly code = 'PROMPT_BLOCK_NAME_TAKEN';

  constructor(name: string) {
    super(`You have a block named "${name}" already: choose another name, or rename it first.`);
  }
}

// No built-in block has the id.
export class BuiltinBlockNotFound extends NotFoundError {
  readonly code = 'BUILTIN_BLOCK_NOT_FOUND';

  constructor(id: string) {
    super(`No built-in block has the id ${id}.`);
  }
}

// A built-in block has this id already: an id is chosen once and never changes.
export class BuiltinBlockIdTaken extends ConflictError {
  readonly code = 'BUILTIN_BLOCK_ID_TAKEN';

  constructor(id: string) {
    super(`A built-in block has the id ${id} already.`);
  }
}

// A built-in block has this name already.
export class BuiltinBlockNameTaken extends ConflictError {
  readonly code = 'BUILTIN_BLOCK_NAME_TAKEN';

  constructor(name: string) {
    super(`A built-in block is named "${name}" already.`);
  }
}
