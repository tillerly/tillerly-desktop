// Settings › Worktrees (D84, D206): the working copies of the member's tickets on their machine, which it
// never deletes on its own. "Not pushed": on no branch of the code host, as the
// clone last fetched it — a listing fetches nothing.
export const worktrees = {
  page: {
    title: 'Worktrees',
    description: 'The working copies your agents made of your repositories, one per ticket.',
  },
  // The detail pane, a sheet on a narrow window.
  panes: {
    open: 'Details',
    label: 'Details',
  },
  title: 'Worktrees on this machine',
  refresh: 'Refresh',
  // A worktree's state in one word, on its row; its detail says it whole.
  summary: {
    removing: 'Deleting',
    inUse: 'In use',
    unread: 'Not read',
    changed: 'Changed',
    clean: 'Clean',
  },
  // The worktree chosen, in the detail pane. Delete asks first, saying what is lost.
  detail: {
    heading: 'Worktree · {{ticket}}',
    choose: 'Choose a worktree to see its state.',
    project: 'Project',
    branch: 'Branch',
    state: 'Git state',
    changed: 'Last commit',
    layout: 'Layout',
    inUse: 'A session is queued or running here: it can be deleted once the session ends.',
    open: 'Open the ticket',
    delete: 'Delete the worktree',
  },
  // A worktree of the layout before the slots' folders (D86), kept for its owner to finish or
  // delete.
  oldLayout: 'Old layout',
  noProject: 'Not a project of yours',
  listed_one: 'Listed {{when}} · {{count}} worktree',
  listed_other: 'Listed {{when}} · {{count}} worktrees',
  state: {
    inUse: 'Session queued or running',
    // Its state is read again when the session in its slot ends.
    busy: 'Not read: a session runs in its slot',
    unread: 'Not read: git could not read it',
    uncommitted: 'Changes not committed',
    notPushed_one: '{{count}} commit not pushed',
    notPushed_other: '{{count}} commits not pushed',
    clean: 'Clean',
  },
  confirm: {
    title: 'Delete the worktree of {{ticket}}?',
    unread: 'Its git state was not read: any work not pushed is lost.',
    both_one: 'Its changes not committed and its commit not pushed are lost.',
    both_other: 'Its changes not committed and its {{count}} commits not pushed are lost.',
    uncommitted: 'Its changes not committed are lost.',
    notPushed_one: 'Its commit not pushed is lost.',
    notPushed_other: 'Its {{count}} commits not pushed are lost.',
    safe: 'Its work is on the code host: a session makes it again from its branch.',
    // A detached worktree is on no branch to make it again from.
    safeDetached: 'Its work is on the code host.',
    delete: 'Delete',
  },
  // A deletion the Runner did not answer within a minute: it may not have heard it.
  removalSilent: 'Your machine did not answer: try again.',
  empty: {
    notListed: 'Not listed yet: your machine lists them once it is connected.',
    none: 'No worktree on this machine.',
  },
  runner: {
    connecting: 'Your machine is connecting: it lists its worktrees once it is online.',
    connectingListed: 'Your machine is connecting: these are its worktrees as it last listed them.',
    offline: 'Your machine is not connected: these are its worktrees as it last listed them.',
    none: 'No machine yet: its worktrees show here once it is set up.',
    silent: 'Your machine did not answer: try again.',
  },
} as const;
