/** Mirrors Prisma `UserRole` — use @prisma/client in services; this is for docs and helpers. */
export enum UserRole {
  ADMIN = 'ADMIN',
  STORE_OWNER = 'STORE_OWNER',
  MANAGER = 'MANAGER',
  CASHIER = 'CASHIER',
  INVENTORY_MANAGER = 'INVENTORY_MANAGER',
  ACCOUNTANT = 'ACCOUNTANT',
}

/** Staff roles assignable per store location (not platform roles). */
export const LOCATION_STAFF_ROLES = [
  UserRole.MANAGER,
  UserRole.CASHIER,
  UserRole.INVENTORY_MANAGER,
  UserRole.ACCOUNTANT,
] as const;
