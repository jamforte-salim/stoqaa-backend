/**
 * Create or update a platform ADMIN user.
 *
 * Usage:
 *   npm run admin:create -- --email you@example.com --password 'YourPass1'
 *   npm run admin:create -- --email you@example.com --password 'YourPass1' --name "Your Name"
 *
 * Env (optional):
 *   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, BCRYPT_SALT_ROUNDS
 */
import '../prisma/load-env';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { resolveDatabaseUrl } from '../libs/service/src/database-url';

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1]?.trim() || undefined;
}

function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'admin';
  return local
    .replace(/[._+-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

async function main() {
  const email = (
    readArg('--email') ??
    process.env.ADMIN_EMAIL ??
    ''
  )
    .trim()
    .toLowerCase();

  const password = readArg('--password') ?? process.env.ADMIN_PASSWORD ?? '';
  const name = (
    readArg('--name') ??
    process.env.ADMIN_NAME ??
    nameFromEmail(email || 'admin')
  ).trim();

  if (!email) {
    console.error('Missing email. Pass --email or set ADMIN_EMAIL.');
    process.exit(1);
  }

  if (!password || password.length < 8) {
    console.error('Missing or weak password. Pass --password (min 8 chars) or set ADMIN_PASSWORD.');
    process.exit(1);
  }

  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);
  const passwordHash = await bcrypt.hash(password, saltRounds);

  const adapter = new PrismaPg({ connectionString: resolveDatabaseUrl() });
  const prisma = new PrismaClient({ adapter });

  try {
    const admin = await prisma.user.upsert({
      where: { email },
      update: {
        name,
        passwordHash,
        role: UserRole.ADMIN,
        active: true,
      },
      create: {
        name,
        email,
        passwordHash,
        role: UserRole.ADMIN,
        active: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
      },
    });

    console.log('Admin account ready.');
    console.log('  id    :', admin.id);
    console.log('  name  :', admin.name);
    console.log('  email :', admin.email);
    console.log('  role  :', admin.role);
    console.log('  active:', admin.active);
    console.log('');
    console.log('Login: POST /v1/auth/login');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
