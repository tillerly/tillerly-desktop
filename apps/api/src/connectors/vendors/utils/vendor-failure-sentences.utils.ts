import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../../common/domain-error';
import type {
  VendorConnectionFailures,
  VendorFailureSentences,
  VendorFailureStrategy,
} from '../vendors.interface';

// How a connection to a vendor fails, said once for every provider (D196): the table VendorConnections
// asks — no connector, no credential, an expired one — and the error of an API not reachable, built
// from the provider's failure strategy. The sentences are one model per failure, in the vendor's name
// and its credential's word; a strategy may say its own instead.
@Injectable()
export class VendorFailureSentencesUtils {
  // What VendorConnections.forUse and forSite refuse with, in the vendor's words.
  connectionOf<C>(strategy: VendorFailureStrategy<C>, context: C): VendorConnectionFailures {
    const sentences = this.sentencesOf(strategy, context);
    const errorOf = (sentence: string): DomainError => strategy.errorOf(context, sentence);
    return {
      notFound: () => errorOf(sentences.notFound()),
      noCredential: (name) => errorOf(sentences.noCredential(name)),
      expired: (expiry) => errorOf(sentences.expired(expiry)),
    };
  }

  // The error of a request that never reached the vendor (VendorFailures.unreachable).
  unreachableOf<C>(strategy: VendorFailureStrategy<C>, context: C): (cause: string) => DomainError {
    const sentences = this.sentencesOf(strategy, context);
    return (cause) => strategy.errorOf(context, sentences.unreachable(cause));
  }

  // The sentences the strategy says, given the models in its vendor's name and credential's word.
  private sentencesOf<C>(strategy: VendorFailureStrategy<C>, context: C): VendorFailureSentences {
    return strategy.sentencesOf(context, this.modelsOf(strategy.vendor, strategy.credential));
  }

  // One model per failure: no connector reads as no credential, since a member adds both on one page.
  private modelsOf(vendor: string, credential: string): VendorFailureSentences {
    const missing = () => `${vendor} has no ${credential}: add one on the Connectors page`;
    return {
      notFound: missing,
      noCredential: missing,
      expired: ({ on }) =>
        `The ${vendor} ${credential} expired on ${on}: renew it on the Connectors page`,
      unreachable: (cause) => `${vendor} API not reachable: ${cause}`,
    };
  }
}
