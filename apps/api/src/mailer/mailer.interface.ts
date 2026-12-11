// An email the service sends: to one address, in English plain text.
export interface Mail {
  to: string;
  subject: string;
  text: string;
}
