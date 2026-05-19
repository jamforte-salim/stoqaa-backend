import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { PrismaService, serviceResponse } from '@app/service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async platformOverview() {
    const [owners, businesses, locations, staff] = await Promise.all([
      this.prisma.user.count({ where: { role: UserRole.STORE_OWNER } }),
      this.prisma.business.count(),
      this.prisma.store.count(),
      this.prisma.user.count({
        where: {
          role: {
            in: [
              UserRole.MANAGER,
              UserRole.CASHIER,
              UserRole.INVENTORY_MANAGER,
              UserRole.ACCOUNTANT,
            ],
          },
        },
      }),
    ]);

    return serviceResponse({
      message: 'Platform overview',
      data: { owners, businesses, locations, staff },
    });
  }
}
