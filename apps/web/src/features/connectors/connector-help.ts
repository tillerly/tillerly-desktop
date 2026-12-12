import { connectors } from '@/lib/i18n/en/connectors';
import { isKeyOf } from '@/lib/i18n/keys';
import type { ConnectorGuidance } from '@tillerly/contracts/connectors/connectors.types';

// The help of a connector, as its plug-in names it in the API's catalogue (ConnectorView.guidance):
// how to create the credential it stores here, how to authorize it inside the harness, and the
// example of its API URL. Its words are the bundle's, under the key the API names: a string of the
// catalogue, looked up in the English bundle, whose keys every language has. A key the bundle
// lacks — a plug-in newer than the dashboard — and a connector a human adds show none. Nothing here
// knows a vendor.

const { credential, harness, apiUrl } = connectors.help;

// The help keys of a connector's guidance: how to create its credential, how to authorize it in
// the harness, the example of its API URL — each a key of the bundle, or none.
export const credentialHelpOf = ({ credentialHelp: key }: ConnectorGuidance) =>
  isKeyOf(credential, key) ? (`help.credential.${key}` as const) : undefined;

export const harnessHelpOf = ({ harnessHelp: key }: ConnectorGuidance) =>
  isKeyOf(harness, key) ? (`help.harness.${key}` as const) : undefined;

export const apiUrlExampleOf = ({ apiUrlExample: key }: ConnectorGuidance) =>
  isKeyOf(apiUrl, key) ? (`help.apiUrl.${key}` as const) : undefined;
