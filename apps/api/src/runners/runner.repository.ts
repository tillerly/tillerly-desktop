import type {
  MemberRunnerRecord,
  NewPairingRequest,
  OpenPairing,
  PairingApproval,
  PairingClaim,
  PairingRenewal,
  RunnerOfToken,
  RunnerRecord,
  RunnerVersions,
  TokenIssue,
} from './runners.interface';
import type { TenantRef } from '../tenancy/tenancy.interface';
import type { ApprovalOutcome } from './runners.types';

// The people's Runners (D54, D175: one per person) and the pairings Runners ask for (D75): their
// tokens' hashes, when they were last seen.
export abstract class RunnerRepository {
  // The person's Runner not revoked, if one is paired.
  abstract findPaired(userId: string): Promise<RunnerRecord | null>;

  // The Runner not revoked of each person who is a member of the tenant: Settings › Teams.
  abstract pairedOfMembers(tenant: TenantRef): Promise<MemberRunnerRecord[]>;

  // The person's sessions running now, in every tenant of theirs: on their Runner, since a person has
  // one (D6).
  abstract countRunning(userId: string): Promise<number>;

  // A Runner's request to be paired; the pairings no Runner asks about any more go first.
  abstract requestPairing(request: NewPairingRequest): Promise<void>;

  // The pairing a code's hash finds while it is open at that time: not approved, not expired.
  abstract findOpenPairing(codeHash: string, at: Date): Promise<OpenPairing | null>;

  // Joins the open transaction: the person's paired Runner revoked, and the number revoked.
  abstract revokePaired(userId: string, at: Date): Promise<number>;

  // Joins the open transaction: the person's new Runner, and the pairing linked to it while still
  // open (else refused PAIRING_CODE_REFUSED, nothing written) — or another machine of theirs still
  // paired (runners_one_paired_per_user), nothing written.
  abstract approvePairing(approval: PairingApproval): Promise<ApprovalOutcome>;

  // The pairing a Runner's secret finds, kept valid a while longer by its asking; null once expired.
  abstract renewPairing(renewal: PairingRenewal): Promise<PairingClaim | null>;

  // Joins the open transaction: the token of a Runner that has none and is not revoked, and its
  // pairing gone. The number of Runners written.
  abstract issueToken(issue: TokenIssue): Promise<number>;

  abstract findByTokenHash(tokenHash: string): Promise<RunnerOfToken | null>;

  abstract seen(runnerId: string, at: Date): Promise<void>;

  // What its hello said of its versions (D117), written before the hello is accepted or refused.
  abstract recordVersions(runnerId: string, versions: RunnerVersions): Promise<void>;

  abstract lastSeenOf(userId: string): Promise<Date | null>;
}
