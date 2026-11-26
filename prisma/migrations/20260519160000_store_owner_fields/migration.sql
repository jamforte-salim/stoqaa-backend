-- AlterTable
ALTER TABLE "businesses" ADD COLUMN "category" TEXT,
ADD COLUMN "country" TEXT,
ADD COLUMN "stateCity" TEXT;

-- AlterTable
ALTER TABLE "stores" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
