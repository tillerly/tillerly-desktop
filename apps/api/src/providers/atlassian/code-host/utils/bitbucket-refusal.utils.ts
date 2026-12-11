import { Injectable } from '@nestjs/common';
import { JsonUtils } from '../../../../common/utils/json.utils';
import { BITBUCKET_REFUSAL_FALLBACK } from '../bitbucket.constants';
import type { BitbucketRefusal } from '../bitbucket.types';
import { refusalSchema } from '../bitbucket.validators';

// Why Bitbucket answered 403, from its error body: a missing scope names the required and the granted
// ones, anything else (IP allowlist, no access to the repository) is told by its message.
@Injectable()
export class BitbucketRefusalUtils {
  constructor(private readonly json: JsonUtils) {}

  describe(body: string): string {
    const refusal = this.json.parseText({ text: body, schema: refusalSchema });
    return refusal ? this.sentenceOf(refusal) : BITBUCKET_REFUSAL_FALLBACK;
  }

  private sentenceOf({ error: { message, detail } }: BitbucketRefusal): string {
    const scopes =
      typeof detail === 'string'
        ? this.sentence(detail)
        : detail?.required
          ? `required scopes: ${detail.required.join(', ') || 'none'}; granted: ${detail.granted?.join(', ') || 'none'}`
          : '';
    return (
      [this.sentence(message), scopes].filter(Boolean).join('. ') || BITBUCKET_REFUSAL_FALLBACK
    );
  }

  private sentence(text: string | undefined): string {
    return text?.trim().replace(/\.$/, '') ?? '';
  }
}
