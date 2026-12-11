// The example's open invitations into Acme, by the token of their links: one for a person with no
// account, who joins with a password; one a person signed in accepts; one an admin revokes.
export const EXAMPLE_JOIN_TOKEN = 'example-invitation-for-jordan';
export const EXAMPLE_ACCEPT_TOKEN = 'example-invitation-for-casey';
export const EXAMPLE_REVOKE_TOKEN = 'example-invitation-for-riley';

export const EXAMPLE_INVITEES = {
  join: 'jordan@acme.example.com',
  accept: 'casey@acme.example.com',
  revoke: 'riley@acme.example.com',
} as const;

// The ids of the example's invitations.
export const EXAMPLE_INVITATION_IDS = {
  join: 'invitation-jordan',
  accept: 'invitation-casey',
  revoke: 'invitation-riley',
} as const;

// The prefix of the id of an invitation a write makes (the user who joins and their member take the
// world's, USER_ID_PREFIX and MEMBER_ID_PREFIX).
export const INVITATION_ID_PREFIX = 'invitation';

// An invitation the organization has not (InvitationNotFound, 404), and a token of none open
// (InvitationNotOpen, 400).
export const INVITATION_NOT_FOUND = 'INVITATION_NOT_FOUND';
export const INVITATION_NOT_OPEN = {
  code: 'INVITATION_NOT_OPEN',
  message: 'This invitation was accepted, revoked or has expired: ask for a new one.',
} as const;
