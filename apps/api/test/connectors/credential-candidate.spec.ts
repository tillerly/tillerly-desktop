import { describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import type { ConnectorForUse } from '../../src/connectors/connectors.interface';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import type { ProbeVerdict } from '../../src/connectors/probes/probes.interface';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { ConnectorRulesUtils } from '../../src/connectors/utils/connector-rules.utils';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import type { CredentialData } from '../../src/credentials/credentials.interface';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { OWNER } from '../tenancy/owner-fixtures';
import { INTEGRATIONS } from './catalogue-fixtures';

// A credential tried before it is stored (D223): sealed into a candidate that a test reads and nothing
// records on, carried by the connector in place of its stored one, and refused when its test says the
// vendor refused it — never when the test failed for another reason.
const credentials = new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils()));
const connectors = new ConnectorMapper(
  credentials,
  new ConnectorNamesUtils(
    new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
  ),
  new IntegrationsUtils(INTEGRATIONS),
);
const rules = new ConnectorRulesUtils();

const NOW = new Date('2026-12-21T09:00:00Z');
const EXPIRES = new Date('2027-06-30T23:59:59.999Z');

const SEALED: CredentialData = {
  label: 'GitHub token',
  username: null,
  secret: 'v1:sealed-new',
  hint: '…oken',
  expiresAt: EXPIRES,
};

const GITHUB: ConnectorForUse = {
  tenantId: OWNER.tenantId,
  memberId: OWNER.memberId,
  id: 'connector-github',
  key: 'github',
  name: 'GitHub',
  kind: 'api',
  authMode: 'credential',
  authScheme: 'bearer',
  url: 'https://api.github.com',
  harnessServerName: null,
  tracker: 'github',
  builtIn: true,
  credential: null,
};

const verdictOf = (validations: ProbeVerdict['validations']): ProbeVerdict => ({
  outcome: {
    status: 'error',
    message: 'GitHub refused the token (401): it is wrong, expired or revoked',
  },
  validations,
});

describe('A credential tried before it is stored (D223)', () => {
  test('Given a sealed credential, when it becomes a candidate, then it has no id, was never tested, and holds the ciphertext that would be stored', () => {
    expect(credentials.toCandidate(SEALED, NOW)).toEqual({
      id: '',
      label: 'GitHub token',
      username: null,
      hint: '…oken',
      expiresAt: EXPIRES,
      status: 'unknown',
      statusMessage: null,
      validatedAt: null,
      updatedAt: NOW,
      encryptedSecret: 'v1:sealed-new',
    });
  });

  test('Given a connector and a candidate, when the connector carries it, then every field is the connector’s and the credential the candidate', () => {
    const candidate = credentials.toCandidate(SEALED, NOW);

    const tried = connectors.withCredential(GITHUB, candidate);

    expect(tried.credential).toBe(candidate);
    expect(Object.keys(tried).sort()).toEqual(Object.keys(GITHUB).sort());
    expect(tried.url).toBe(GITHUB.url);
    expect(tried.authScheme).toBe(GITHUB.authScheme);
  });

  test('Given the test refused the credential, when it is judged, then it is refused, naming the connector and the vendor’s reason', () => {
    const refusal = rules.candidateRefusal({ connector: GITHUB, verdict: verdictOf(['error']) });

    expect(refusal?.code).toBe('CREDENTIAL_REFUSED_NOT_SAVED');
    expect(refusal?.message).toBe(
      'GitHub refused this token, so it was not saved and nothing changed: GitHub refused the token (401): it is wrong, expired or revoked',
    );
  });

  test.each([
    ['the test passed', ['ok' as const]],
    ['the test failed saying nothing of the credential (not reachable, a 5xx)', []],
  ])('Given %s, when it is judged, then it may be stored', (_what, validations) => {
    expect(
      rules.candidateRefusal({ connector: GITHUB, verdict: verdictOf(validations) }),
    ).toBeNull();
  });
});
