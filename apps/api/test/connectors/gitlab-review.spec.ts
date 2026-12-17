import { describe, expect, test } from 'vitest';
import { GitLabMapper } from '../../src/providers/gitlab/code-host/gitlab.mapper';
import type {
  GitLabDiscussionPayload,
  GitLabMergeRequestPayload,
  GitLabNotePayload,
} from '../../src/providers/gitlab/code-host/gitlab.types';
import { GitLabCursorUtils } from '../../src/providers/gitlab/code-host/utils/gitlab-cursor.utils';
import { GitLabReviewUtils } from '../../src/providers/gitlab/code-host/utils/gitlab-review.utils';

// GitLab's merge requests and notes as the service reads them: the commit a merge request
// landed as, the notes a review reads, the cursors, and the mapper that writes them in the domain's
// words — each built with `new`.
const reviews = new GitLabReviewUtils();
const cursors = new GitLabCursorUtils();
const mapper = new GitLabMapper(cursors, reviews);

const mergeRequest = (
  state: GitLabMergeRequestPayload['state'],
  merge: string | null,
  squash: string | null,
): GitLabMergeRequestPayload => ({
  iid: 4,
  title: 'MR 4',
  state,
  source_branch: 'fix/shop-4',
  target_branch: 'main',
  source_project_id: 70,
  target_project_id: 70,
  author: { id: 7, username: 'dev', name: null },
  created_at: '2026-11-20T09:00:00Z',
  updated_at: null,
  merge_commit_sha: merge,
  squash_commit_sha: squash,
  sha: 'h'.repeat(40),
});

const note = (id: number, system: boolean, resolvable: boolean, resolved: boolean) =>
  ({
    id,
    body: `note ${id}`,
    author: { id: 9, username: 'reviewer', name: null },
    created_at: '2026-11-20T10:00:00Z',
    system,
    resolvable,
    resolved,
    position: null,
  }) satisfies GitLabNotePayload;

const discussion = (notes: GitLabNotePayload[]): GitLabDiscussionPayload => ({ notes });

describe('GitLabReviewUtils: what a merge request and its notes mean', () => {
  test.each([
    ['a merge commit', 'merged', 'm'.repeat(40), 's'.repeat(40), 'm'.repeat(40)],
    ['a squash', 'merged', null, 's'.repeat(40), 's'.repeat(40)],
    ['a fast-forward', 'merged', null, null, 'h'.repeat(40)],
    ['an open one', 'opened', 'm'.repeat(40), null, null],
    ['a locked one', 'locked', null, null, null],
    ['a closed one', 'closed', null, null, null],
  ] as const)(
    'Given %s, when the commit it landed as is asked, then it is %s’s',
    (_case, state, merge, squash, landed) => {
      expect(reviews.landedCommitOf(mergeRequest(state, merge, squash))).toBe(landed);
    },
  );

  test('Given a note GitLab wrote, a resolved thread, an open thread with a reply and a note alone, when the notes a review reads are asked, then only the open thread’s and the note alone are, each reply naming its thread’s first note', () => {
    const notes = reviews.reviewedNotesOf([
      discussion([note(1, true, false, false)]),
      discussion([note(2, false, true, true), note(3, false, true, true)]),
      discussion([note(4, false, true, false), note(5, false, true, false)]),
      discussion([note(6, false, false, false)]),
    ]);

    expect(notes.map(({ note: read, parentId }) => [read.id, parentId])).toEqual([
      [4, null],
      [5, 4],
      [6, null],
    ]);
  });
});

describe('GitLabCursorUtils: its cursors, opaque to the domain', () => {
  test('Given a note, when its cursor is written and read back, then it is its time and its id, ordered by the id alone', () => {
    const cursor = cursors.ofNote(note(42, false, false, false));

    expect(cursor).toBe('2026-11-20T10:00:00Z|42');
    expect(cursors.noteIdOf(cursor)).toBe(42);
    expect(cursors.noteIdOf('42')).toBe(42);
    expect(cursors.newest(['2027-01-01T00:00:00Z|3', cursor, null])).toBe(cursor);
  });

  test.each([null, '', 'junk', '|-4', '|1.5', 'x|0'])(
    'Given the value %s, when it is read as a note’s cursor, then it is none',
    (value) => {
      expect(cursors.noteIdOf(value)).toBe(0);
    },
  );

  test('Given pages and offsets, when they are read and continued, then a value that is none starts at the first, and the page GitLab names next is the cursor, none when it names none', () => {
    expect([
      cursors.pageOf(null),
      cursors.pageOf('3'),
      cursors.pageOf('-2'),
      cursors.pageOf('x'),
    ]).toEqual([1, 3, 1, 1]);
    expect(cursors.cursorOf(3)).toBe('3');
    expect(cursors.cursorOf(null)).toBeNull();
    expect([cursors.offsetOf(null), cursors.offsetOf('50'), cursors.offsetOf('-1')]).toEqual([
      0, 50, 0,
    ]);
    expect(cursors.nextOffsetOf(50, 70)).toBe('50');
    expect(cursors.nextOffsetOf(100, 70)).toBeNull();
  });
});

describe('GitLabMapper: in the domain’s words', () => {
  test('Given a merged merge request whose author has no name, when it is mapped, then it is a merged pull request by its username, landed as its merge commit', () => {
    expect(mapper.toPullRequest(mergeRequest('merged', 'm'.repeat(40), null))).toEqual({
      id: 4,
      title: 'MR 4',
      state: 'merged',
      sourceBranch: 'fix/shop-4',
      destinationBranch: 'main',
      author: 'dev',
      authorIds: ['7', 'dev'],
      createdOn: '2026-11-20T09:00:00Z',
      updatedOn: null,
      mergeCommit: 'm'.repeat(40),
      headCommit: 'h'.repeat(40),
    });
  });

  test('Given a project of a nested group and a branch with no commit read, when they are mapped, then the project is named after its path’s last segment, and the branch has no date', () => {
    expect(
      mapper.toRepository({
        path_with_namespace: 'acme/platform/shop',
        default_branch: null,
        last_activity_at: null,
      }),
    ).toEqual({
      slug: 'acme/platform/shop',
      name: 'shop',
      remoteUrl: 'https://gitlab.com/acme/platform/shop.git',
      mainBranch: null,
      updatedOn: null,
    });
    expect(mapper.toBranch({ name: 'main', commit: null })).toEqual({
      name: 'main',
      committedOn: null,
    });
  });
});
