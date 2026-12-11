import { z } from 'zod';
import { REFUSAL_CODES, STATUS } from '../../http/http.constants';
import { FakeRefusal } from '../../http/http.errors';

// A parameter of a path read by its schema, as the API's pipe reads one (`:hash`, `:number`, a
// worktree's id): refused 400 REQUEST_REJECTED when it does not parse.
export class ParamsUtils {
  parsed<Value>(schema: z.ZodType<Value>, value: string): Value {
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      throw new FakeRefusal(STATUS.rejected, REFUSAL_CODES.rejected, z.prettifyError(parsed.error));
    }
    return parsed.data;
  }
}
