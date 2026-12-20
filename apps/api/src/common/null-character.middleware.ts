import type { NextFunction, Request, Response } from 'express';
import { NULL_CHARACTER_REFUSED } from './common.constants';
import { RequestRejected } from './common.errors';
import { NullCharacterUtils } from './utils/null-character.utils';

// A target holding a null character (U+0000) — `%00` in an id of the path or a value of the query —,
// refused at the door, before any guard: PostgreSQL stores no text that holds one, and the member
// guard reads the tenant of the path itself, where a statement the database refused answered 500.
// Handed to the exception filter as `400 REQUEST_REJECTED`. The body is read later, once the guards
// and the rate limits let the request in (NullCharacterInterceptor).
export const nullCharacterMiddleware = () => {
  const texts = new NullCharacterUtils();
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues = texts.targetIssuesOf(req.originalUrl);
    if (issues.length === 0) {
      next();
      return;
    }
    next(new RequestRejected(NULL_CHARACTER_REFUSED, issues));
  };
};
