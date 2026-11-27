import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { canCreateStaffRole } from '@app/enum';
import { PrismaService } from './prisma.service';

/** Shared staff-creation rules for stores and users modules. */
export class StaffPolicy {
  static assertCanCreate(actorRole: UserRole, targetRole: UserRole) {
    if (!canCreateStaffRole(actorRole, targetRole)) {
      throw new ForbiddenException(
        `Your role cannot create a ${targetRole} account`,
      );
    }
  }

  static async assertSingleManagerPerLocation(
    prisma: PrismaService,
<<<<<<< HEAD
    storeId: number,
    role: UserRole,
    excludeUserId?: number,
=======
    storeId: string,
    role: UserRole,
    excludeUserId?: string,
>>>>>>> feature-x
  ) {
    if (role !== UserRole.MANAGER) return;

    const existing = await prisma.user.count({
      where: {
        storeId,
        role: UserRole.MANAGER,
        active: true,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
    });
    if (existing > 0) {
      throw new ConflictException(
        'This location already has a general manager. Deactivate the current one first.',
      );
    }
  }
}
