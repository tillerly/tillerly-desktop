import { describe, expect, test } from 'vitest';
import {
  ServiceRunnerNotPaired,
  ServiceVariableNotSet,
  ServiceVariableUnwritable,
} from '../../src/service/service.errors';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ServiceInstallUtils } from '../../src/service/utils/service-install.utils';
import { ServiceProgramUtils } from '../../src/service/utils/service-program.utils';
import { hostOf } from './service-host';
import { RUNNER_SERVICES } from '../../src/service/service.constants';

// The service's install: what it is refused on — a Runner not paired, a name to record the process
// does not set, a value its file cannot hold — and the service it writes otherwise, the application's
// binary as Node on the Runner of its bundles with --service, recording a few variables and the names
// asked, never the whole environment.

// The process of hostOf, one variable more.
const withVariable = (name: string, value: string): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(hostOf().environment).concat([[name, value]]));

const installs = new ServiceInstallUtils(
  new ServiceProgramUtils(new OptionalUtils(), RUNNER_SERVICES.development),
);

describe('What service install is refused on', () => {
  test('Given a Runner paired, when it installs its service, then nothing refuses it', () => {
    expect(installs.refusalOf(installs.factsOf(hostOf(), [], true))).toBeNull();
  });

  test('Given a Runner not paired, when it installs its service, then it is refused, saying to pair it first', () => {
    const refusal = installs.refusalOf(installs.factsOf(hostOf(), [], false));

    expect(refusal).toBeInstanceOf(ServiceRunnerNotPaired);
    expect(refusal?.message).toBe(
      'This machine is not paired: pair it first, then its service is installed',
    );
  });

  test('Given an --env name this terminal does not set, when the service is installed, then it is refused, naming it', () => {
    const refusal = installs.refusalOf(
      installs.factsOf(hostOf(), ['HTTPS_PROXY', 'NO_PROXY'], true),
    );

    expect(refusal).toBeInstanceOf(ServiceVariableNotSet);
    expect(refusal?.message).toContain('NO_PROXY');
    expect(refusal?.message).not.toContain('HTTPS_PROXY');
  });

  test('Given a recorded value holding a carriage return, when the service is installed, then it is refused, naming the variable and never its value', () => {
    const host = hostOf({
      environment: withVariable('API_TOKEN', 'secret-from-a-crlf-file\r'),
    });

    const refusal = installs.refusalOf(installs.factsOf(host, ['API_TOKEN'], true));

    expect(refusal).toBeInstanceOf(ServiceVariableUnwritable);
    expect(refusal?.message).toContain('API_TOKEN');
    expect(refusal?.message).not.toContain('secret-from-a-crlf-file');
  });

  test('Given a recorded value holding a tab, when the service is installed, then nothing refuses it: its file holds a tab', () => {
    const host = hostOf({ environment: withVariable('LANG', 'en\tGB') });

    expect(installs.refusalOf(installs.factsOf(host, [], true))).toBeNull();
  });
});

describe('The service it writes', () => {
  test('Given the application, when the service is written, then it starts its binary as Node on the Runner of its bundles with --service', () => {
    const host = hostOf();

    expect(installs.unitOf(host, '/Users/bea/.tillerly', []).program).toEqual([
      host.node,
      '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle/runner/main.js',
      '--service',
    ]);
  });

  test('Given a terminal holding a secret, when the service is written, then it records the few variables it needs, the data directory always, and nothing else', () => {
    const { environment } = installs.unitOf(hostOf(), '/Users/bea/.tillerly', []);

    expect(environment).toEqual({
      PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
      LANG: 'en_GB.UTF-8',
      TILLERLY_DATA_DIR: '/Users/bea/.tillerly',
    });
  });

  test("Given --env names, when the service is written, then those variables are recorded too, with this terminal's values", () => {
    const host = hostOf({
      environment: withVariable('NODE_EXTRA_CA_CERTS', '/Users/bea/caddy-root.crt'),
    });

    expect(installs.unitOf(host, '/data', ['HTTPS_PROXY']).environment).toEqual({
      PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
      LANG: 'en_GB.UTF-8',
      NODE_EXTRA_CA_CERTS: '/Users/bea/caddy-root.crt',
      HTTPS_PROXY: 'http://proxy.acme.example:3128',
      TILLERLY_DATA_DIR: '/data',
    });
  });
});
