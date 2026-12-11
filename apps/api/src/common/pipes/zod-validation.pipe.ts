import { PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { RequestRejected } from '../common.errors';

// The edge of every route: a body, a query or a param leaves it parsed, or not at all.
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.map(String).join('.'),
        message: issue.message,
      }));
      throw new RequestRejected(z.prettifyError(result.error), issues);
    }
    return result.data;
  }
}
