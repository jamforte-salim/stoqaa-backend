import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { PrismaService, serviceResponse } from '@app/service';
import { RegisterOwnerDto, LoginDto, StaffLoginDto } from '@app/dto';
import { JwtPayload } from '@app/strategy';

@Injectable()
export class AuthService {
  private readonly saltRounds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {
    this.saltRounds = Number(config.get('BCRYPT_SALT_ROUNDS') ?? 10);
  }

  async registerOwner(data: RegisterOwnerDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existing)
      throw new ConflictException('An account with that email already exists');

    const passwordHash = await bcrypt.hash(data.password, this.saltRounds);
    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        passwordHash,
        role: UserRole.OWNER,
      },
    });

    return serviceResponse({
      message: 'Registration successful',
      data: await this.issueTokens(user),
    });
  }

  async loginEmail(data: LoginDto) {
    if (!data.email) throw new UnauthorizedException('Email is required');
    const user = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (!user || !user.active)
      throw new UnauthorizedException('Invalid credentials');

    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return serviceResponse({
      message: 'Login successful',
      data: await this.issueTokens(user),
    });
  }

  async loginStaff(data: StaffLoginDto) {
    const store = await this.prisma.store.findUnique({
      where: { organizationId: data.storeId },
    });
    if (!store) throw new UnauthorizedException('Invalid store id');

    const user = await this.prisma.user.findFirst({
      where: { storeId: store.id, username: data.username, active: true },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return serviceResponse({
      message: 'Login successful',
      data: await this.issueTokens(user),
    });
  }

  async refresh(refreshToken: string) {
    const hash = this.hashToken(refreshToken);
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hash },
    });
    if (!row || row.revokedAt || row.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: row.userId },
    });
    if (!user || !user.active)
      throw new UnauthorizedException('Invalid refresh token');

    await this.prisma.refreshToken.update({
      where: { id: row.id },
      data: { revokedAt: new Date() },
    });
    return serviceResponse({
      message: 'Token refreshed',
      data: await this.issueTokens(user),
    });
  }

  async logout(refreshToken: string) {
    const hash = this.hashToken(refreshToken);
    await this.prisma.refreshToken
      .update({ where: { tokenHash: hash }, data: { revokedAt: new Date() } })
      .catch(() => null);
    return serviceResponse({ message: 'Logged out' });
  }

  async issueTokensForUser(userId: number) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return this.issueTokens(user);
  }

  async issueTokensForStore(userId: number, storeId: number) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return this.issueTokens(user, storeId);
  }

  async listMyStores(userId: number) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (user.role !== UserRole.OWNER)
      throw new ForbiddenException('Only owners can list their stores');
    const stores = await this.prisma.store.findMany({
      where: { ownerId: userId },
      select: { id: true, organizationId: true, name: true },
      orderBy: { createdAt: 'asc' },
    });
    return serviceResponse({ message: 'Stores retrieved', data: stores });
  }

  async switchStore(userId: number, storeId: number) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (user.role !== UserRole.OWNER)
      throw new ForbiddenException('Only owners can switch stores');
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
    });
    if (!store || store.ownerId !== userId)
      throw new NotFoundException('Store not found or not owned by you');
    const tokens = await this.issueTokens(user, storeId);
    return serviceResponse({
      message: 'Store switched',
      data: { store, ...tokens },
    });
  }

  private async issueTokens(user: User, storeId?: number) {
    const payload: JwtPayload = {
      sub: user.id,
      storeId: storeId ?? user.storeId,
      role: user.role,
      username: user.username,
      email: user.email,
    };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get('JWT_SECRET'),
      expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN') ?? '1d',
    });

    const refreshToken = crypto.randomBytes(48).toString('hex');
    const days = this.parseExpiryDays(
      this.config.get('JWT_REFRESH_EXPIRES_IN') ?? '30d',
    );
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        storeId: user.storeId,
        username: user.username,
      },
    };
  }

  private hashToken(token: string) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private parseExpiryDays(s: string): number {
    const m = /^(\d+)([dhm])$/.exec(s);
    if (!m) return 30;
    const n = Number(m[1]);
    if (m[2] === 'd') return n;
    if (m[2] === 'h') return n / 24;
    if (m[2] === 'm') return n / (24 * 60);
    return 30;
  }
}
