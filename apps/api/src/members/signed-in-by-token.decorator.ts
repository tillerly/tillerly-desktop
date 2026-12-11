import { SetMetadata } from '@nestjs/common';
import { SIGNED_IN_BY_TOKEN } from './members.constants';

// A controller whose caller proves itself with a token of its own — the Runner with runner.token, an
// agent with its run token — and is no member: the member guard leaves its routes alone.
export const SignedInByToken = () => SetMetadata(SIGNED_IN_BY_TOKEN, true);
