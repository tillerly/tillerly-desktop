import { Injectable } from '@nestjs/common';
import { VENDOR_TOKEN } from '../../connectors/vendors/vendors.constants';
import type {
  VendorFailureSentences,
  VendorFailureStrategy,
} from '../../connectors/vendors/vendors.interface';
import type { VendorError } from '../../connectors/connectors.errors';
import { GITLAB_NAME } from './gitlab.constants';
import type { GitLabErrorKind } from './gitlab.interface';

// How a GitLab connection fails (D196): GitLab's token, said in the models' sentences, as the error of
// the port that reads (the code host's, the tracker's, the CI's).
@Injectable()
export class GitLabFailureStrategy implements VendorFailureStrategy<GitLabErrorKind> {
  readonly vendor = GITLAB_NAME;
  readonly credential = VENDOR_TOKEN;

  errorOf(kind: GitLabErrorKind, sentence: string): VendorError {
    return kind.of(sentence);
  }

  sentencesOf(_kind: GitLabErrorKind, models: VendorFailureSentences): VendorFailureSentences {
    return models;
  }
}
