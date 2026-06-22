import { UserRole } from '@prisma/client';

import { AuthUser } from '@app/decorator';

export function isAdmin(user: Pick<AuthUser, 'role'>): boolean {
  return user.role === UserRole.ADMIN;
}

/** Admin bypasses role-guarded routes and store ownership checks. */
export function isAdminOrRole(
  user: Pick<AuthUser, 'role'>,
  role: UserRole,
): boolean {
  return isAdmin(user) || user.role === role;
}
