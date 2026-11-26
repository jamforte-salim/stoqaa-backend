import { UserRole } from '@prisma/client';

export const STAFF_ROLE_LABELS: Partial<
  Record<UserRole, { label: string; description: string }>
> = {
  [UserRole.CASHIER]: {
    label: 'Cashier',
    description: 'Operates the POS terminal',
  },
  [UserRole.MANAGER]: {
    label: 'General Manager',
    description: 'Manages daily operations at one location',
  },
  [UserRole.INVENTORY_MANAGER]: {
    label: 'Inventory Manager',
    description: 'Controls stock and products',
  },
  [UserRole.ACCOUNTANT]: {
    label: 'Accountant',
    description: 'Handles financial reports',
  },
};

const CAN_CREATE: Partial<Record<UserRole, UserRole[]>> = {
  [UserRole.ADMIN]: [
    UserRole.MANAGER,
    UserRole.CASHIER,
    UserRole.INVENTORY_MANAGER,
    UserRole.ACCOUNTANT,
  ],
  [UserRole.STORE_OWNER]: [
    UserRole.MANAGER,
    UserRole.CASHIER,
    UserRole.INVENTORY_MANAGER,
    UserRole.ACCOUNTANT,
  ],
  [UserRole.MANAGER]: [
    UserRole.CASHIER,
    UserRole.INVENTORY_MANAGER,
    UserRole.ACCOUNTANT,
  ],
};

export function canCreateStaffRole(
  actorRole: UserRole,
  targetRole: UserRole,
): boolean {
  return CAN_CREATE[actorRole]?.includes(targetRole) ?? false;
}
