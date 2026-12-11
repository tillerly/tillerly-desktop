import { SetMetadata } from '@nestjs/common';
import { ACCESS_LEVEL } from './members.constants';
import type { AccessLevel } from './members.types';

// A route any user signed in may call, a member of an organization or not: their own profile, and
// accepting the invitation that makes them one (D51).
export const SignedInAsUser = () => SetMetadata<string, AccessLevel>(ACCESS_LEVEL, 'user');
