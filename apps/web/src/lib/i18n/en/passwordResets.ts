// A password forgotten: two steps of one page, as the wireframes have them. The code's
// step never says whether an account uses the email.
export const passwordResets = {
  title: 'Choose a new password',
  description: 'We send a code to your email.',
  email: 'Email',
  submit: 'Send a code',
  back: 'Back to sign in',
  code: {
    title: 'Check your email',
    description: 'If an account uses {{email}}, we sent it a code of {{digits}} digits.',
    password: 'New password',
    submit: 'Set the new password',
    // Under the button: a reset ends every other sign-in of the person.
    signsOut: 'Signs you out everywhere else.',
  },
  invalid: {
    email: 'Enter an email address.',
    password: 'Choose a password of {{min}} characters or more.',
  },
} as const;
