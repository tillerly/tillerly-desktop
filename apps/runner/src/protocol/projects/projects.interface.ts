// A git repository found in a folder: what the scan and the Runner's checkout read of it.
export interface ScannedRepository {
  name: string;
  path: string;
  remoteUrl: string | null;
}

// A project as a Runner on any machine can find it: by its id, its name and its git remote, never by
// a path; and, for a member of the code host, what its own clone is made from (D83): the SSH URL its
// code host gives the repository, and the branch its working tree follows.
export interface CheckoutProject {
  id: string;
  name: string;
  remoteUrl: string | null;
  cloneUrl: string | null;
  baseBranch: string | null;
  // The path, on this machine, of the SSH key of the project's code host account; null: the machine's
  // git login.
  sshKeyPath: string | null;
}

// A session that works in the repository of one project.
interface ProjectCheckout {
  project: CheckoutProject;
}

// A ticket a resolver session may work on (D86): one its slot holds, or the one it is started for,
// with the branch it pushes — the one recorded, else its prefix and key.
export interface SessionTicket {
  key: string;
  branch: string;
}

// A resolver's session: its repository, its slot, whose folder holds its tickets' repositories, and the
// tickets whose repositories it may open and push.
interface WorktreesCheckout extends ProjectCheckout {
  slot: number;
  tickets: SessionTicket[];
}

// A session that works in the folder of a plan, and reads the plan's repositories.
interface PlanCheckout {
  planId: string;
  repositories: CheckoutProject[];
}

// What each kind of working area is asked with: the repository itself (the triage), the repository
// and its worktrees folder beside it (a resolver), the folder of a plan with its repositories (the
// planner, the publisher).
export interface CheckoutRequests {
  repository: ProjectCheckout;
  worktrees: WorktreesCheckout;
  plan: PlanCheckout;
}
