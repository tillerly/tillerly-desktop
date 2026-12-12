-- A code of six digits is one aggregate, whatever it is for (D189): the registrations and the password
-- resets waiting for their code move into one table, keyed by what the code is for and the email it was
-- sent to. The rows of the two tables are dropped, not copied: each lives fifteen minutes, and a person
-- whose code was waiting asks for a new one.

-- CreateEnum
CREATE TYPE "OneTimeCodePurpose" AS ENUM ('registration', 'password_reset');

-- CreateTable
CREATE TABLE "one_time_codes" (
    "id" TEXT NOT NULL,
    "purpose" "OneTimeCodePurpose" NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "password_hash" TEXT,
    "code_hash" TEXT NOT NULL,
    "tries" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "one_time_codes_pkey" PRIMARY KEY ("id"),
    -- Hand-written: what Prisma cannot say.
    CONSTRAINT one_time_codes_tries_check CHECK (tries >= 0 AND tries <= 5),
    CONSTRAINT one_time_codes_email_normalized CHECK (email = lower(btrim(email))),
    CONSTRAINT one_time_codes_details_by_purpose CHECK (
        (purpose = 'registration') = (name IS NOT NULL AND password_hash IS NOT NULL)
        AND (name IS NULL) = (password_hash IS NULL)
    )
);

-- CreateIndex
CREATE UNIQUE INDEX "one_time_codes_purpose_email_key" ON "one_time_codes"("purpose", "email");

-- CreateIndex
CREATE INDEX "one_time_codes_expires_at_idx" ON "one_time_codes"("expires_at");

-- DropTable
DROP TABLE "registrations";

-- DropTable
DROP TABLE "password_resets";
