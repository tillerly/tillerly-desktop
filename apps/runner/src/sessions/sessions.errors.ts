import { RejectedError } from '../common/domain-error';

// A job whose member's Policy asks what the code's fixed limits never give (D153): the API
// refuses such a rule, and the Runner refuses the job again whatever it says.
export class MemberPolicyRefused extends RejectedError {
  readonly code = 'MEMBER_POLICY_REFUSED';

  constructor(reason: string) {
    super(`Refused by the machine: ${reason}`);
  }
}

// A command secret's command failed before the session: the session does not start, and its
// output is never told — it may hold the secret.
export class CommandSecretFailed extends RejectedError {
  readonly code = 'COMMAND_SECRET_FAILED';

  constructor(variable: string, detail: string) {
    super(
      `The command of $${variable} ${detail}: run it yourself to sign in, then start the session again`,
    );
  }
}

// A folder a session would be given beside its working folder (--add-dir) that its rules protect
// (D176): a harness may let a session write its working folders whatever its sandbox says, so the
// session does not start.
export class ProtectedFolderAdded extends RejectedError {
  readonly code = 'PROTECTED_FOLDER_ADDED';

  constructor(folder: string) {
    super(
      `${folder} is protected on this machine, and is never a session's working folder: refused`,
    );
  }
}

// A link of a session's working folders whose real path reaches what the session may never read —
// a file of it, or a folder holding one (D176): Claude Code matches a CLAUDE.md's import
// against its rules as written, then follows the link, so the session does not start. The message
// names the link, never what it reaches.
export class LinkToUnreadFile extends RejectedError {
  readonly code = 'LINK_TO_UNREAD_FILE';

  constructor(link: string) {
    super(
      `${link} is a link to what no session reads on this machine, which a repository's instructions for agents could import past this machine's rules: refused. Remove the link, then start the session again`,
    );
  }
}

// A link of a session's working folders to a folder outside them (D176): an import through it
// reaches whatever that folder holds — its own links, never walked, `/proc/self/root` on Linux —, so
// the session does not start, whatever the folder holds today. The message names the link only.
export class LinkToOutsideFolder extends RejectedError {
  readonly code = 'LINK_TO_OUTSIDE_FOLDER';

  constructor(readonly link: string) {
    super(
      `${link} is a link to a folder outside this session's working folders, through which a repository's instructions for agents could import any file it reaches: refused. Remove the link, or allow its folder on this session's page in Tillerly Desktop, then start the session again`,
    );
  }
}

// A link a build tool's allowance or the machine's settings let land outside the working folders,
// landing in a cache a confined session writes (D176): an agent could leave there a link to any
// file, which an import through it would follow, so the allowance does not count.
export class AllowedLinkInCache extends RejectedError {
  readonly code = 'ALLOWED_LINK_IN_CACHE';

  constructor(link: string) {
    super(
      `${link} lands in a folder this machine allows, but inside a cache its sessions write, where an agent could leave a link to any file: refused. Remove that folder from those your sessions may write, on Settings › This machine, or the link, then start the session again`,
    );
  }
}

// A folder of a session's working folders the Runner cannot list (D176): a link in it could
// not be checked, and a file in it still opens by its name (`chmod 111`), so the session does not
// start — the check never passes a folder over in silence.
export class UnlistedWorkingFolder extends RejectedError {
  readonly code = 'WORKING_FOLDER_UNLISTED';

  constructor(folder: string) {
    super(
      `${folder} cannot be listed, so the links in it cannot be checked: refused. Let your user read it (chmod u+r), or remove it, then start the session again`,
    );
  }
}
