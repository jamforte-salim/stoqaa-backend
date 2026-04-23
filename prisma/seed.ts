/**
 * Dev seed. Creates a demo store + owner + manager + cashier plus a couple
 * of products so you can hit the API immediately.
 *
 * Run:  pnpm prisma:seed   (or  npm run prisma:seed)
 */
import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Pass@123', 10);

  const owner = await prisma.user.upsert({
    where: { email: 'owner@stoqaa.dev' },
    update: {},
    create: {
      name: 'Demo Owner',
      email: 'owner@stoqaa.dev',
      phone: '08000000001',
      role: UserRole.OWNER,
      passwordHash,
    },
  });

  const store = await prisma.store.upsert({
    where: { organizationId: 'DEMO001' },
    update: {},
    create: {
      organizationId: 'DEMO001',
      name: 'Blessing Supermarket',
      address: 'Wuse 2, Abuja',
      phone: '08000000000',
      email: 'blessing@stoqaa.dev',
      currency: 'NGN',
      ownerId: owner.id,
      settings: { create: { taxPercentage: 7.5, receiptFooter: 'Thank you for shopping with us!' } },
    },
  });

  await prisma.user.update({
    where: { id: owner.id },
    data: { storeId: store.id, username: 'owner' },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager@stoqaa.dev' },
    update: {},
    create: {
      name: 'Demo Manager',
      email: 'manager@stoqaa.dev',
      username: 'manager',
      role: UserRole.MANAGER,
      passwordHash,
      storeId: store.id,
    },
  });

  const cashier = await prisma.user.upsert({
    where: { email: 'cashier@stoqaa.dev' },
    update: {},
    create: {
      name: 'Demo Cashier',
      email: 'cashier@stoqaa.dev',
      username: 'cashier',
      role: UserRole.CASHIER,
      passwordHash,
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
  console.log('  Organization ID:', store.organizationId);
  console.log('  Owner login   :', owner.email, ' / Pass@123');
  console.log('  Manager login :', manager.email, ' / Pass@123');
  console.log('  Cashier login :', store.organizationId, '/', cashier.username, '/ Pass@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
