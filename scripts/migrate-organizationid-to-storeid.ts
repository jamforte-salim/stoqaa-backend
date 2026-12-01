import '../prisma/load-env';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { resolveDatabaseUrl } from '../libs/service/src/database-url';

const adapter = new PrismaPg({ connectionString: resolveDatabaseUrl() });
const prisma = new PrismaClient({ adapter });

async function main() {
  // 1. Add storeId column (nullable initially)
  await prisma.$executeRaw`
    ALTER TABLE "stores" ADD COLUMN "storeId" TEXT;
  `;
  console.log('Added storeId column');

  // 2. Copy organizationId values to storeId
  await prisma.$executeRaw`
    UPDATE "stores" SET "storeId" = "organizationId";
  `;
  console.log('Copied organizationId to storeId');

  // 3. Drop organizationId column
  await prisma.$executeRaw`
    ALTER TABLE "stores" DROP COLUMN "organizationId";
  `;
  console.log('Dropped organizationId column');

  // 4. Add unique constraint on storeId
  await prisma.$executeRaw`
    ALTER TABLE "stores" ADD CONSTRAINT "stores_storeId_key" UNIQUE ("storeId");
  `;
  console.log('Added unique constraint on storeId');

  // 5. Verify using raw SQL
  const rows = await prisma.$queryRawUnsafe<Array<{ id: string; name: string; storeId: string }>>(
    `SELECT id, name, storeId FROM stores ORDER BY name;`
  );
  console.log('Stores after migration:');
  for (const s of rows) {
    console.log(`  ${s.name}: storeId=${s.storeId}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
