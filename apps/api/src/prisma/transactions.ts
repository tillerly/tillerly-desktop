// A unit of work that several modules write in, each through its own repository: what they write
// inside `run` commits together, or not at all when `work` throws. A call already inside one joins
// it as a part of its own: when that part throws, only its writes are undone, and the unit of work
// goes on if its caller catches the failure. The parts of one unit run one after the other, never
// at once. A service depends on this token; the Prisma repositories that join write through
// PrismaTransactions.client().
export abstract class Transactions {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
}
