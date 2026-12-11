// A reset waiting for its code: the code's HMAC, never the code; one per person.
export interface NewPasswordReset {
  userId: string;
  codeHash: string;
  expiresAt: Date;
}

// A reset under its tries, a code just counted against it.
export interface OpenPasswordReset {
  id: string;
}

// A reset asked for a person's email, as its work after the answer reads it: whom it resets, and when.
export interface PasswordResetAsked {
  email: string;
  userId: string;
  at: Date;
}
