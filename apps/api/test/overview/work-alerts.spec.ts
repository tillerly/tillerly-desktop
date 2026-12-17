import { describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { AlertRulesUtils } from '../../src/overview/utils/alert-rules.utils';
import type { WorkspaceSettings } from '../../src/settings/settings.types';

// AlertRulesUtils.workAlerts: what the first start lacks — the repositories folder, asked only of a
// member whose projects come from one; then a project enabled, wherever they come from — and what
// waits for the human.
const rules = new AlertRulesUtils(
  new CredentialExpiryUtils(new DateFormatUtils()),
  new OptionalUtils(),
);

const titlesOf = (
  workspace: WorkspaceSettings,
  enabledProjects: number,
  openHumanActions = 0,
): string[] =>
  rules.workAlerts({ workspace, enabledProjects, openHumanActions }).map((alert) => alert.title);

const FROM_A_FOLDER: WorkspaceSettings = { reposRoot: '/repos', projectsSource: 'folder' };
const NO_FOLDER: WorkspaceSettings = { reposRoot: null, projectsSource: 'folder' };
const FROM_THE_CODE_HOST: WorkspaceSettings = { reposRoot: null, projectsSource: 'code_host' };

describe('AlertRulesUtils.workAlerts', () => {
  test('Given projects that come from a folder, when none is set, then only the folder is asked for', () => {
    expect(titlesOf(NO_FOLDER, 0)).toEqual(['No repositories folder']);
  });

  test('Given projects that come from the code host, when no folder is set, then none is asked for: a project enabled is, until there is one', () => {
    expect(titlesOf(FROM_THE_CODE_HOST, 0)).toEqual(['No project enabled']);
    expect(titlesOf(FROM_THE_CODE_HOST, 1)).toEqual([]);
  });

  test('Given a folder set, when no project is enabled and items wait, then both are said', () => {
    expect(titlesOf(FROM_A_FOLDER, 0, 2)).toEqual(['No project enabled', '2 items need you']);
    expect(titlesOf(FROM_A_FOLDER, 1)).toEqual([]);
  });
});
