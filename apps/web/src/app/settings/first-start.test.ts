import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';
import { describe, expect, test } from 'vitest';
import { runnerView } from '@/mocks/fixtures/runner';
import { projectView } from '@/mocks/fixtures/workspace';
import { checklistOf, doneCountOf } from './first-start';
import { harnessView as harness } from './settings-fixtures';

// What the agents still need (`checklistOf`, `doneCountOf`): everything done; nothing done, each
// step to do in the order of the first start — the Runner first — with where it is done; a harness
// with no model and a disabled project with tickets counting for nothing; no folder asked of who takes
// their projects from the code host; the steps done counted.
const FOLDER_SET: WorkspaceSettings = {
  reposRoot: '/Users/you/projects',
  projectsSource: 'folder',
};
const NO_FOLDER: WorkspaceSettings = { reposRoot: null, projectsSource: 'folder' };

const READY = {
  runner: runnerView(),
  harnesses: [harness({})],
  workspace: FOLDER_SET,
  projects: [projectView()],
};

describe('checklistOf', () => {
  test('Given a Runner paired, a harness ready, a folder and a project enabled with its tickets, when the checklist is read, then everything is done', () => {
    expect(checklistOf(READY).map((item) => item.done)).toEqual([true, true, true, true]);
  });

  test('Given nothing set up, when the checklist is read, then each step is to do, in the order of the first start, with where it is done', () => {
    expect(
      checklistOf({
        runner: null,
        harnesses: [harness({ status: 'error', defaultModelId: null })],
        workspace: NO_FOLDER,
        projects: [projectView({ connectors: { tickets: null, documentation: null, logs: null } })],
      }),
    ).toEqual([
      { step: 'runner', done: false, to: '/settings/runner' },
      { step: 'harness', done: false, to: '/settings/harness' },
      { step: 'folder', done: false, to: '/settings/projects' },
      { step: 'project', done: false, to: '/settings/projects' },
    ]);
  });

  test('Given projects that come from the code host and no folder, when the checklist is read, then no folder is asked for: the step is done', () => {
    const items = checklistOf({
      runner: READY.runner,
      harnesses: READY.harnesses,
      workspace: { reposRoot: null, projectsSource: 'code_host' },
      projects: READY.projects,
    });

    expect(items.map((item) => item.done)).toEqual([true, true, true, true]);
  });

  test('Given a harness checked but with no model, or a project with tickets that is disabled, when the checklist is read, then neither counts', () => {
    expect(
      checklistOf({
        ...READY,
        harnesses: [harness({ defaultModelId: null })],
        projects: [projectView({ enabled: false })],
      }).map((item) => item.done),
    ).toEqual([true, false, true, false]);
  });
});

describe('doneCountOf', () => {
  test('Given a Runner paired and nothing else, when the steps done are counted, then it is one', () => {
    const items = checklistOf({
      runner: runnerView(),
      harnesses: [],
      workspace: NO_FOLDER,
      projects: [],
    });
    expect(doneCountOf(items)).toBe(1);
  });
});
