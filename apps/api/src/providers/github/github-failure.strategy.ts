import { Injectable } from '@nestjs/common';
import { VENDOR_TOKEN } from '../../connectors/vendors/vendors.constants';
import type {
  VendorFailureSentences,
  VendorFailureStrategy,
} from '../../connectors/vendors/vendors.interface';
import type { VendorError } from '../../connectors/connectors.errors';
import { GITHUB_NAME } from './github.constants';
import type { GitHubErrorKind } from './github.interface';

// How a GitHub connection fails (D196): GitHub's token, said in the models' sentences, as the error of
// the port that reads (the code host's, the tracker's, the CI's).
@Injectable()
export class GitHubFailureStrategy implements VendorFailureStrategy<GitHubErrorKind> {
  readonly vendor = GITHUB_NAME;
  readonly credential = VENDOR_TOKEN;

  errorOf(kind: GitHubErrorKind, sentence: string): VendorError {
    return kind.of(sentence);
  }

  sentencesOf(_kind: GitHubErrorKind, models: VendorFailureSentences): VendorFailureSentences {
    return models;
  }
}
