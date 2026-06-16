import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '@app/service';

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  getHello(): string {
    return 'Hello World!';
  }

  async getHealth() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'up',
        database: 'connected',
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'degraded',
        database: 'unavailable',
        message:
          'API is running but the database is unreachable. Check DATABASE_URL.',
      });
    }
  }
}
