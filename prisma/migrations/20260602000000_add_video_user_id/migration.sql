-- Add Clerk ownership to videos so each account only sees its own uploads.
ALTER TABLE "Video" ADD COLUMN "userId" TEXT NOT NULL DEFAULT '';

