-- A confined session's network is closed (D202): the Runner's proxy refuses a host that is neither a
-- registry of its list nor a destination of the member's Policy, and the run keeps that refusal with
-- its destinations. A value added to the enum: no row is rewritten.

-- AlterEnum
ALTER TYPE "DestinationRefusal" ADD VALUE 'not_allowed';
