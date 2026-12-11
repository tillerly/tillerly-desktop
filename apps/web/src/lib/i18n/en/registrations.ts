// A person registers alone (D174): the two steps of one page, as the wireframes have them. An
// organization is a super admin's to make: it is never registered here.
export const registrations = {
  title: 'Create your account',
  description: 'Your own space; an organization can come later.',
  name: 'Name',
  email: 'Email',
  password: 'Password',
  submit: 'Create account',
  haveAccount: 'Have an account?',
  signIn: 'Sign in',
  // The code's step: the email it was sent to, its length and its life, the API's.
  code: {
    title: 'Check your email',
    description:
      'We sent a code of {{digits}} digits to {{email}}. It works for {{minutes}} minutes.',
    submit: 'Verify',
  },
  invalid: {
    name: 'Enter your name.',
    email: 'Enter an email address.',
    password: 'Choose a password of {{min}} characters or more.',
  },
} as const;
