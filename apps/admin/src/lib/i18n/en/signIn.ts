// Signing in to the control panel and out of it (D115, D116). The refusals are the API's
// own sentences: "Email or password is wrong." — the same for an email nobody has —, and "Too many
// attempts: try again in N minutes.", with the minutes the API counts.
export const signIn = {
  title: 'Sign in',
  // A super admin is made by the platform (D116), never from this page.
  description: 'The control panel, for the super admins of the platform.',
  email: 'Email',
  password: 'Password',
  submit: 'Sign in',
  // No email is sent (D115): another super admin, or the platform's token from the server, makes a
  // super admin a new password link.
  forgotten: 'Forgot your password? Ask another super admin for a link to set a new one.',
  signOut: 'Sign out',
  invalid: {
    email: 'Enter an email address.',
    password: 'Enter your password.',
  },
} as const;
