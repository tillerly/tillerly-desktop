// Why there is no plan usage to show, as the API words it: an API key has no plan, or the harness
// cannot tell.
export const UsageNote = ({ message }: { message: string }) => (
  <p className="text-sm text-muted-foreground">{message}</p>
);
