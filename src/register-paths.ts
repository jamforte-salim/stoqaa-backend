/**
 * Prisma 7 generates the client under dist/generated/prisma. Compiled app code
 * still requires("@prisma/client"); remap only that exact specifier at runtime.
 * Subpaths like @prisma/client/runtime/* must resolve from node_modules.
 */
import Module from 'node:module';
import { join } from 'node:path';

type ResolveFilename = (
  request: string,
  parent: NodeModule,
  isMain: boolean,
  options?: unknown,
) => string;

interface ModuleWithResolveFilename {
  _resolveFilename: ResolveFilename;
}

const moduleInternals = Module as unknown as ModuleWithResolveFilename;

const distDir = join(__dirname, '..');
const generatedClient = join(distDir, 'generated', 'prisma', 'client');

const resolveFilename = moduleInternals._resolveFilename;

moduleInternals._resolveFilename = function (
  request: string,
  parent: NodeModule,
  isMain: boolean,
  options?: unknown,
) {
  if (request === '@prisma/client') {
    return resolveFilename.call(this, generatedClient, parent, isMain, options);
  }
  return resolveFilename.call(this, request, parent, isMain, options);
};
