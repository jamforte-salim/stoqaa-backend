import './prisma/load-env';
import { defineConfig } from 'prisma/config';
import { resolveDatabaseUrl } from './libs/service/src/database-url';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node -r tsconfig-paths/register prisma/seed.ts',
  },
  datasource: {
    url: resolveDatabaseUrl(),
  },
});
