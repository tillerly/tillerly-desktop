import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type { SignInClient } from './sign-ins.types';
import { signInClientHeadersSchema } from './sign-ins.validators';

// Who begins a sign-in on the five routes that begin one (D175): a browser, or Tillerly Desktop's
// main process on the machine its `Tillerly-Device-Name` names — read from the request's headers by
// their schema, a `Tillerly-Client` of another shape refused REQUEST_REJECTED as a body is.
export const SignInClientOf = createParamDecorator(
  (_data: undefined, context: ExecutionContext): SignInClient =>
    new ZodValidationPipe(signInClientHeadersSchema).transform(
      context.switchToHttp().getRequest<Request>().headers,
    ),
);
