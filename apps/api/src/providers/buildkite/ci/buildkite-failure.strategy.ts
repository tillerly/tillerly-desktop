import { Injectable } from '@nestjs/common';
import { VENDOR_CREDENTIAL } from '../../../connectors/vendors/vendors.constants';
import type {
  VendorFailureSentences,
  VendorFailureStrategy,
} from '../../../connectors/vendors/vendors.interface';
import { CiError } from '../../../connectors/ci/ci.errors';
import { BUILDKITE_NAME } from './buildkite.constants';

// How a Buildkite connection fails (D196): its credential, said in the models' sentences, as the CI's
// error with no status — for its builds and its logs alike.
@Injectable()
export class BuildkiteFailureStrategy implements VendorFailureStrategy<null> {
  readonly vendor = BUILDKITE_NAME;
  readonly credential = VENDOR_CREDENTIAL;

  errorOf(_context: null, sentence: string): CiError {
    return new CiError(sentence);
  }

  sentencesOf(_context: null, models: VendorFailureSentences): VendorFailureSentences {
    return models;
  }
}
