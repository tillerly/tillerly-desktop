import type { DomainError } from '../../common/domain-error';

// What the prompt blocks read alone, never the dashboard: interfaces that carry a domain error
// class, which no contract may import (D177). They stay out of prompt-blocks.interface.ts, which
// @tillerly/contracts exports.

// What a write a unique index refused means: the index, by its name, and the refusal it answers.
export interface UniqueKeyRefusal {
  index: string;
  refusal: () => DomainError;
}
