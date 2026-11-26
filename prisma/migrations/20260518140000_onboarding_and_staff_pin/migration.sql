-- Business profile fields (onboarding)
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'NGN';

-- Store location label for ID generation
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "location" TEXT;

-- Staff sign-in PIN + online presence
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "signInPinHash" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isOnline" BOOLEAN NOT NULL DEFAULT false;

-- Username globally unique (drop per-store composite if present)
DROP INDEX IF EXISTS "users_storeId_username_key";
CREATE UNIQUE INDEX IF NOT EXISTS "users_username_key" ON "users"("username") WHERE "username" IS NOT NULL;
