// What a write of a person's folder stores (D179): undefined leaves it as it is.
export interface WorkspaceData {
  reposRoot?: string | null;
}

// A member's change of their own resolvers, from this many to this many (D58). A lowering is refused
// while a resolver it turns off — above `to`, up to `from` — has a session of theirs queued or running.
// A resolver off already is not one it turns off: the sessions waiting on it wait whatever the member
// lowers.
export interface ResolverSlotsChange {
  actorId: string;
  from: number;
  to: number;
}
