import { Injectable } from '@nestjs/common';
import { VENDOR_CREDENTIAL } from '../../../connectors/vendors/vendors.constants';
import type {
  VendorFailureSentences,
  VendorFailureStrategy,
} from '../../../connectors/vendors/vendors.interface';
import { JIRA_NAME } from './jira.constants';
import { JiraError } from './jira.errors';

// How a Jira connection fails (D196), in Jira's own sentences rather than the models': a member may
// have several Jira connectors, one per site, so a refusal names the site asked (the context, null
// when the connector was named) or the connector, never Jira alone.
@Injectable()
export class JiraFailureStrategy implements VendorFailureStrategy<string | null> {
  readonly vendor = JIRA_NAME;
  readonly credential = VENDOR_CREDENTIAL;

  errorOf(_site: string | null, sentence: string): JiraError {
    return new JiraError(sentence);
  }

  sentencesOf(site: string | null): VendorFailureSentences {
    return {
      notFound: () =>
        `No Jira connector has ${site ?? 'this site'} as its site: set the Site URL of its connector on the Connectors page`,
      noCredential: (name) => `${name} has no credential: add one on the Connectors page`,
      expired: ({ name, on }) =>
        `The credential of ${name} expired on ${on}: renew it on the Connectors page`,
      unreachable: (cause) => `Jira not reachable: ${cause}`,
    };
  }
}
