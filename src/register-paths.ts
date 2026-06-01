/**
 * Prisma 7 generates the client outside node_modules. Compiled JS still
 * requires("@prisma/client"), so map that to the generated client at runtime.
 */
import { register } from 'tsconfig-paths';
import { join } from 'node:path';

register({
  baseUrl: join(__dirname, '..'),
  paths: {
    '@prisma/client': ['generated/prisma/client'],
    '@prisma/client/*': ['generated/prisma/*'],
  },
});
