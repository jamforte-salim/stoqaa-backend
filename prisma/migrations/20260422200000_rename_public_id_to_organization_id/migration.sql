-- Rename publicId -> organizationId on stores table
-- Add column as nullable first to handle existing rows, backfill, then enforce NOT NULL + UNIQUE

ALTER TABLE "stores" ADD COLUMN "organizationId" TEXT;

-- Copy existing publicId values into organizationId
UPDATE "stores" SET "organizationId" = "publicId";

-- Now enforce NOT NULL and add unique constraint
ALTER TABLE "stores" ALTER COLUMN "organizationId" SET NOT NULL;
CREATE UNIQUE INDEX "stores_organizationId_key" ON "stores"("organizationId");

-- Drop old column and its unique index
DROP INDEX IF EXISTS "stores_publicId_key";
ALTER TABLE "stores" DROP COLUMN "publicId";
