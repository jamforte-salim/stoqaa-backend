import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import {
  describeDatabaseTarget,
  getDatabaseEnvironment,
  isLocalDatabaseHost,
  resolveDatabaseUrl,
} from './database-url';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    const connectionString = resolveDatabaseUrl({
      NODE_ENV: config.get<string>('NODE_ENV'),
      DATABASE_URL_DEV: config.get<string>('DATABASE_URL_DEV'),
      DATABASE_URL_PROD: config.get<string>('DATABASE_URL_PROD'),
      DATABASE_URL: config.get<string>('DATABASE_URL'),
    });
    const dbEnv = getDatabaseEnvironment({
      NODE_ENV: config.get<string>('NODE_ENV'),
    });
    const adapter = new PrismaPg({ connectionString });
    super({
      adapter,
      log: dbEnv === 'production' ? ['error'] : ['warn', 'error'],
    });

    const target = describeDatabaseTarget(connectionString);
    this.logger.log(`Prisma configured for ${dbEnv} → ${target}`);

    if (dbEnv === 'production' && isLocalDatabaseHost(connectionString)) {
      this.logger.error(
        'DATABASE_URL points to localhost in production. Remote deploys will fail with ECONNREFUSED.',
      );
    }
  }

  async onModuleInit() {
    try {
      await this.$connect();
      await this.$queryRaw`SELECT 1`;
      this.logger.log('Prisma connected and database is reachable');
    } catch (error) {
      this.logger.error(
        'Prisma could not connect to the database. Check DATABASE_URL / DATABASE_URL_PROD.',
        error instanceof Error ? error.stack : error,
      );
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
