-- Roles: platform admin + renamed owner/inventory roles
ALTER TYPE "UserRole" ADD VALUE 'ADMIN';
ALTER TYPE "UserRole" RENAME VALUE 'OWNER' TO 'STORE_OWNER';
ALTER TYPE "UserRole" RENAME VALUE 'INVENTORY_OFFICER' TO 'INVENTORY_MANAGER';

-- Business profiles (store owner may own many; each has many locations)
CREATE TABLE "businesses" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "businesses_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "businesses_ownerId_idx" ON "businesses"("ownerId");

ALTER TABLE "businesses" ADD CONSTRAINT "businesses_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Link each existing store to a default business for its owner
ALTER TABLE "stores" ADD COLUMN "businessId" INTEGER;

INSERT INTO "businesses" ("name", "ownerId", "updatedAt")
SELECT DISTINCT COALESCE(s."name", 'My Business'), s."ownerId", CURRENT_TIMESTAMP
FROM "stores" s
WHERE s."ownerId" IS NOT NULL;

UPDATE "stores" s
SET "businessId" = b."id"
FROM "businesses" b
WHERE b."ownerId" = s."ownerId" AND s."businessId" IS NULL;

-- Stores without owner: attach to first business or skip (dev only)
UPDATE "stores" SET "businessId" = (SELECT MIN("id") FROM "businesses") WHERE "businessId" IS NULL AND EXISTS (SELECT 1 FROM "businesses");

ALTER TABLE "stores" ALTER COLUMN "businessId" SET NOT NULL;

CREATE INDEX "stores_businessId_idx" ON "stores"("businessId");

ALTER TABLE "stores" ADD CONSTRAINT "stores_businessId_fkey"
    FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
