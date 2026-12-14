import { Injectable } from '@nestjs/common';
import { VENDOR_CREDENTIAL } from '../../../connectors/vendors/vendors.constants';
import type {
  VendorFailureSentences,
  VendorFailureStrategy,
} from '../../../connectors/vendors/vendors.interface';
import { BITBUCKET_NAME } from './bitbucket.constants';
import { BitbucketError } from './bitbucket.errors';

// How a Bitbucket connection fails (D196): its credential (an email and a token), said in the models'
// sentences, as a BitbucketError with no status.
@Injectable()
export class BitbucketFailureStrategy implements VendorFailureStrategy<null> {
  readonly vendor = BITBUCKET_NAME;
  readonly credential = VENDOR_CREDENTIAL;

  errorOf(_context: null, sentence: string): BitbucketError {
    return new BitbucketError(sentence);
  }

  sentencesOf(_context: null, models: VendorFailureSentences): VendorFailureSentences {
    return models;
  }
}
