import { Injectable } from '@nestjs/common';
import { BITBUCKET_QUERY_ESCAPED } from '../bitbucket.constants';

// The values of a Bitbucket query (`q=`): a branch name may hold a quote or a backslash, which git
// allows and the query language reads as its own.
@Injectable()
export class BitbucketQueryUtils {
  quoted(value: string): string {
    return `"${value.replace(BITBUCKET_QUERY_ESCAPED, (character) => `\\${character}`)}"`;
  }
}
