import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { SignInClient } from '../sign-ins.types';
import { desktopClientHeadersSchema } from '../sign-ins.validators';

// Tillerly Desktop's main process, on the machine its `Tillerly-Device-Name` names (D175): the
// only client of the local sign-in — a request without its headers, a browser's,
// is refused REQUEST_REJECTED as a body is.
export const DesktopClientOf = createParamDecorator(
  (_data: undefined, context: ExecutionContext): SignInClient =>
    new ZodValidationPipe(desktopClientHeadersSchema).transform(
      context.switchToHttp().getRequest<Request>().headers,
    ),
);
