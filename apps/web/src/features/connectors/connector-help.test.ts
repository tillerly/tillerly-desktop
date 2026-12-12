import { describe, expect, test } from 'vitest';
import { NO_GUIDANCE } from '@tillerly/contracts/connectors/connectors.constants';
import { apiUrlExampleOf, credentialHelpOf, harnessHelpOf } from './connector-help';
import { i18n } from '@/lib/i18n/i18n';
import { ROLE_CONNECTORS } from '@/mocks/fixtures/workspace';

// Proves the help of a connector: a key its plug-in names gives the bundle's words, a connector a
// human added none, a key the bundle lacks none rather than a raw key; and every key the
// fixtures' catalogue names has words in the bundle — the keys the API sends and the bundle's
// held together by a test, the compiler not typing them.
describe('the help of a connector, as its plug-in names it', () => {
  test('Given a built-in connector whose plug-in names its help, when it is asked, then it is the words of the bundle under that key', () => {
    const guidance = {
      credentialHelp: 'atlassian',
      harnessHelp: 'datadog',
      apiUrlExample: null,
      ticketsKey: null,
    } as const;

    expect(credentialHelpOf(guidance)).toBe('help.credential.atlassian');
    expect(harnessHelpOf(guidance)).toBe('help.harness.datadog');
    expect(i18n.t('connectors:help.credential.atlassian')).toContain('id.atlassian.com');
  });

  test('Given a connector a human added, when its help is asked, then it has none', () => {
    expect(credentialHelpOf(NO_GUIDANCE)).toBeUndefined();
    expect(harnessHelpOf(NO_GUIDANCE)).toBeUndefined();
  });

  test('Given a key the bundle lacks, a plug-in newer than the dashboard, when its help is asked, then it shows none rather than a raw key', () => {
    const newer = {
      credentialHelp: 'forgejo',
      harnessHelp: 'forgejo',
      apiUrlExample: 'forgejo',
      ticketsKey: null,
    };

    expect(credentialHelpOf(newer)).toBeUndefined();
    expect(harnessHelpOf(newer)).toBeUndefined();
    expect(apiUrlExampleOf(newer)).toBeUndefined();
  });

  test("Given the fixtures' catalogue, when each key it names is looked up, then the bundle has words for it: the keys the API sends and the bundle's agree", () => {
    const named = ROLE_CONNECTORS.flatMap(({ guidance }) => [
      { key: guidance.credentialHelp, help: credentialHelpOf(guidance) },
      { key: guidance.harnessHelp, help: harnessHelpOf(guidance) },
      { key: guidance.apiUrlExample, help: apiUrlExampleOf(guidance) },
    ]).filter(({ key }) => key !== null);

    expect(named.length).toBeGreaterThan(0);
    expect(named.filter(({ help }) => help === undefined)).toEqual([]);
  });
});
