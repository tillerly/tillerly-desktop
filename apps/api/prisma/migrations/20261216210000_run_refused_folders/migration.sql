-- The folders a session was refused that its owner may allow on their machine (D206): a row each, as the
-- tools it was denied. A new type and a new table: no row is rewritten.

-- CreateEnum
CREATE TYPE "RefusedFolderKind" AS ENUM ('link', 'cache');

-- CreateTable
CREATE TABLE "run_refused_folders" (
    "run_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "kind" "RefusedFolderKind" NOT NULL,
    "path" TEXT NOT NULL,

    CONSTRAINT "run_refused_folders_pkey" PRIMARY KEY ("run_id","position")
);

-- AddForeignKey
ALTER TABLE "run_refused_folders" ADD CONSTRAINT "run_refused_folders_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
