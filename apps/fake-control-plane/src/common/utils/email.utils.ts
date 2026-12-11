// An email as the fake compares two: its case aside, as the API's citext column reads it.
export class EmailUtils {
  keyOf(email: string): string {
    return email.toLowerCase();
  }
}
