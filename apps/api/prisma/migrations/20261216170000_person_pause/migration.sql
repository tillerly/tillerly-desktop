-- A person pauses their sessions (D204): the pause is theirs, whatever their tenant or their machine,
-- and a queued run that waits for its end says so by a code of its own. A nullable column and a value
-- added to a CHECK: no row is rewritten.

-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN "paused_at" TIMESTAMPTZ(3);

-- The closed list of the codes a run waits by, hand-written.
ALTER TABLE "runs" DROP CONSTRAINT "runs_blocked_code_check";
ALTER TABLE "runs" ADD CONSTRAINT "runs_blocked_code_check"
  CHECK ("blocked_code" = ANY (ARRAY['paused', 'runner_offline', 'runner_connecting', 'runner_not_paired', 'other']));
