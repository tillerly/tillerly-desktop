// Signing in and out (D115), and the ways in beside it. The refusals are the API's own sentences:
// "Email or password is wrong." — the same for an email nobody has, so the page
// never tells who is a user —, and "Too many attempts: try again in N minutes.", with the minutes the
// API counts.
export const signIn = {
  title: 'Sign in',
  // The design's words (07-sign-in), amended: a person registers alone, and a forgotten password
  // is reset by email.
  description: 'With your email and password.',
  email: 'Email',
  password: 'Password',
  submit: 'Sign in',
  forgotten: 'Forgot your password?',
  noAccount: 'No account yet?',
  createOne: 'Create one',
  // Kept, so that an invited person does not register alone.
  invited: 'Invited to an organization? Open the link in your invitation.',
  signOut: 'Sign out',
  invalid: {
    email: 'Enter an email address.',
    password: 'Enter your password.',
  },
  // A code sent by email, asked on the second step of a registration and of a password reset: its
  // field, and the two ways out of the step.
  code: {
    label: 'Code',
    sendAgain: 'Send a new code',
    anotherEmail: 'Use another email',
    invalid: 'Enter the {{digits}} digits of the code.',
  },
} as const;
