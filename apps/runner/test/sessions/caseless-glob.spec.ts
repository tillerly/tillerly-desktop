import { describe, expect, test } from 'vitest';
import { CaselessGlobUtils } from '../../src/sessions/utils/caseless-glob.utils';

// CaselessGlobUtils.of: a name made blind to case, each letter outside a class both its cases, a
// class kept.

const caseless = new CaselessGlobUtils();

describe('CaselessGlobUtils.of: a name blind to case', () => {
  test.each([
    ['.env', '.[eE][nN][vV]'],
    ['.envrc', '.[eE][nN][vV][rR][cC]'],
    ['.env.[0-DF-df-~!-.]*', '.[eE][nN][vV].[0-DF-df-~!-.]*'],
    ['.env.e[0-WY-wy-~!-.]*', '.[eE][nN][vV].[eE][0-WY-wy-~!-.]*'],
    ['.env.example?*', '.[eE][nN][vV].[eE][xX][aA][mM][pP][lL][eE]?*'],
  ])(
    'Given %s, then each letter outside a class is both its cases, and a class is kept: %s',
    (name, glob) => {
      expect(caseless.of(name)).toBe(glob);
    },
  );
});
