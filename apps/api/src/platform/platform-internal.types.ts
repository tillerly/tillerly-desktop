import type { AppConfig } from '../config/config.interface';

// What the platform module reads alone, never the dashboard: the types that carry the server's
// configuration, which no contract may import (D177). They stay out of platform.types.ts.

// What a token sent to the platform API is checked against (D114): the platform's token, and the key
// both are hashed with before they are compared.
export type PlatformTokenCheck = Pick<AppConfig, 'platformToken' | 'tokenKey'>;
