/**
 * Dev seed. Demo admin, store owner, business, location, manager, cashier, products.
 *
 * Run: npm run prisma:seed
 */
import './load-env';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { resolveDatabaseUrl } from '../libs/service/src/database-url';

const adapter = new PrismaPg({
  connectionString: resolveDatabaseUrl(),
});
const prisma = new PrismaClient({ adapter });
const STAFF_PIN = '482917';

async function main() {
  const passwordHash = await bcrypt.hash('Pass@123', 10);
  const pinHash = await bcrypt.hash(STAFF_PIN, 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@stoqaa.dev' },
    update: {},
    create: {
      name: 'Platform Admin',
      email: 'admin@stoqaa.dev',
      role: UserRole.ADMIN,
      passwordHash,
    },
  });

  const owner = await prisma.user.upsert({
    where: { email: 'owner@stoqaa.dev' },
    update: { role: UserRole.STORE_OWNER },
    create: {
      name: 'Demo Store Owner',
      email: 'owner@stoqaa.dev',
      phone: '08000000001',
      role: UserRole.STORE_OWNER,
      passwordHash,
    },
  });

  let business = await prisma.business.findFirst({
    where: { ownerId: owner.id },
  });
  if (!business) {
    business = await prisma.business.create({
      data: {
        name: 'Blessing Retail Group',
        address: 'Lekki Phase 1',
        phone: '08000000000',
        email: 'blessing@stoqaa.dev',
        currency: 'NGN',
        ownerId: owner.id,
      },
    });
  }

  const store = await prisma.store.upsert({
    where: { organizationId: 'BLEDEM4821' },
    update: { businessId: business.id, location: 'VI' },
    create: {
      organizationId: 'BLEDEM4821',
      businessId: business.id,
      location: 'VI',
      name: 'Blessing Supermarket — Wuse',
      address: 'Wuse 2, Abuja',
      phone: '08000000000',
      email: 'blessing@stoqaa.dev',
      currency: 'NGN',
      ownerId: owner.id,
      settings: {
        create: {
          taxPercentage: 7.5,
          receiptFooter: 'Thank you for shopping with us!',
          bankName: 'VFD Bank',
          bankAccountNumber: '0123456789',
          bankAccountName: 'Stoqaa - Blessing Supermarket',
        },
      },
    },
  });

  await prisma.user.update({
    where: { id: owner.id },
    data: { storeId: store.id, username: 'ownbledem' },
  });

  const managerUsername = 'demvi4821';
  const manager = await prisma.user.upsert({
    where: { username: managerUsername },
    update: {
      role: UserRole.MANAGER,
      signInPinHash: pinHash,
      passwordHash: pinHash,
      storeId: store.id,
    },
    create: {
      name: 'Demo Manager',
      email: 'manager@stoqaa.dev',
      username: managerUsername,
      role: UserRole.MANAGER,
      signInPinHash: pinHash,
      passwordHash: pinHash,
      storeId: store.id,
    },
  });

  const cashier = await prisma.user.upsert({
    where: { email: 'cashier@stoqaa.dev' },
    update: {
      role: UserRole.CASHIER,
      username: 'casvi5913',
      signInPinHash: pinHash,
      passwordHash: pinHash,
      storeId: store.id,
    },
    create: {
      name: 'Demo Cashier',
      email: 'cashier@stoqaa.dev',
      username: 'casvi5913',
      role: UserRole.CASHIER,
      signInPinHash: pinHash,
      passwordHash: pinHash,
      storeId: store.id,
    },
  });

  const products = [
    { name: 'Coca-Cola 50cl', barcode: '5449000000996', cost: 250, sell: 400, qty: 100 },
    { name: 'Pringles Original', barcode: '5053990101214', cost: 1200, sell: 1800, qty: 40 },
  ];

  for (const p of products) {
    const product = await prisma.product.upsert({
      where: { storeId_barcode: { storeId: store.id, barcode: p.barcode } },
      update: {},
      create: {
        storeId: store.id,
        name: p.name,
        barcode: p.barcode,
        costPrice: p.cost,
        sellingPrice: p.sell,
      },
    });

    await prisma.inventory.upsert({
      where: { productId: product.id },
      update: { quantity: p.qty },
      create: { productId: product.id, storeId: store.id, quantity: p.qty },
    });
  }

  console.log('Seed complete.');
  console.log('  Admin login       :', admin.email, '/ Pass@123');
  console.log('  Store owner login :', owner.email, '/ Pass@123');
  console.log('  Organization ID   :', store.organizationId);
  console.log('  Manager login     :', store.organizationId, '/', manager.username, '/ PIN', STAFF_PIN);
  console.log('  Cashier login     :', store.organizationId, '/', cashier.username, '/ PIN', STAFF_PIN);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
