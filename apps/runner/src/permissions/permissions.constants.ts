import type { PermissionVerdict } from '../harnesses/harnesses.interface';
import type { PermissionAnswer, PermissionKind } from '../protocol/policies/policies.types';
import type { KnownAnswer } from './permissions.types';

// What a session asks, as a line of its log says it (D154): "asks its member to <words> <target>".
export const PERMISSION_KIND_WORDS: Readonly<Record<PermissionKind, string>> = {
  command: 'run outside the sandbox',
  tool: 'call',
  destination: 'reach',
};

// The member's answer, as a line of the run's log says it.
export const PERMISSION_ANSWER_WORDS: Readonly<Record<PermissionAnswer, string>> = {
  once: 'allowed once',
  session: 'allowed for this session',
  always: 'allowed always',
  deny: 'denied',
};

// An ask allowed: by its member, by an answer its session kept, by its machine.
export const PERMISSION_ALLOWED: PermissionVerdict = { allowed: true, message: '' };

// Whether a member's answer decides every call of its kind and target, or only the call they were
// shown: once is that call's; this session, always and
// deny are the kind and target's. A call of other arguments waiting on the request is decided again
// once it is answered once — asked anew, as a request of its own.
export const ANSWER_COVERS_EVERY_CALL: Readonly<Record<PermissionAnswer, boolean>> = {
  once: false,
  session: true,
  always: true,
  deny: true,
};

// What the member's answer gives the asks waiting for it.
export const ANSWERED_VERDICTS: Readonly<Record<PermissionAnswer, PermissionVerdict>> = {
  once: PERMISSION_ALLOWED,
  session: PERMISSION_ALLOWED,
  always: PERMISSION_ALLOWED,
  deny: { allowed: false, message: 'Denied by your member' },
};

// Whether an answer is kept for the rest of the session, by whether an ask of its call was waiting for it: this
// session and always allow the same kind and target again without asking, deny refuses it; once
// is that ask's only — but for an answer nobody waited for any more (the proxy's hold over),
// kept for the next attempt, which spends it.
export const PERMISSION_KEPT: Readonly<Record<PermissionAnswer, (waited: boolean) => boolean>> = {
  once: (waited) => !waited,
  session: () => true,
  always: () => true,
  deny: () => true,
};

// What a session's ask comes to by what it already knows of its kind and target: an answer kept
// decides at once (an answer once kept is spent by it); none, its member is asked.
export const KNOWN_VERDICTS: Readonly<Record<Exclude<KnownAnswer, 'none'>, PermissionVerdict>> = {
  once: PERMISSION_ALLOWED,
  session: PERMISSION_ALLOWED,
  always: PERMISSION_ALLOWED,
  deny: { allowed: false, message: 'Denied by your member for this session' },
};

// What an ask gets when its session stops before its member answers: cancelled, or its Runner
// stopping — the session ends as its stop, and the API closes what is pending.
export const PERMISSION_STOPPED = 'The session stopped before your member answered: denied';

// What a permission prompt gets once its harness's call waited the session's timeout, or closed.
export const PERMISSION_NOT_ANSWERED = 'Your member did not answer in time: denied';

// What a session that takes no Permission request gets: one of a control plane before D154.
export const PERMISSION_NOT_ASKED =
  "This session's control plane takes no Permission request: denied, as before";

// A command its member allowed that its machine did not confirm (D160): refused in the Runner
// app, no Runner app to ask, the app quitting.
export const PERMISSION_NOT_CONFIRMED =
  'Allowed by your member, but not confirmed on this machine: denied';

// The proxy's words once its hold of a CONNECT is over: the request stays pending, and its
// answer applies to the next attempt.
export const DESTINATION_UNANSWERED = 'asked your member: try again once they answer';
