import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import {
  getDatabaseEnvironment,
  resolveDatabaseUrlFromConfig,
} from './database-url';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    const connectionString = resolveDatabaseUrlFromConfig(config);
    const dbEnv = getDatabaseEnvironment({
      NODE_ENV: config.get<string>('NODE_ENV'),
    });
    const adapter = new PrismaPg({ connectionString });
    super({
      adapter,
      log: dbEnv === 'production' ? ['error'] : ['warn', 'error'],
    });
    this.logger.log(`Prisma configured for database environment: ${dbEnv}`);
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Prisma connected');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
