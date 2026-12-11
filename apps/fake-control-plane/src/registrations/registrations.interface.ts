// A registration asked and not yet verified: the person's email, name and password, and the
// code "sent" to the email.
export interface PendingRegistration {
  email: string;
  name: string;
  password: string;
  code: string;
}

// A registration verified: the person made, and their own tenant.
export interface Registered {
  userId: string;
  tenantId: string;
}
