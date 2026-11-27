import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

export interface JwtPayload {
<<<<<<< HEAD
  sub: number;
  storeId: number | null;
=======
  sub: string;
  storeId: string | null;
>>>>>>> feature-x
  role: string;
  username?: string | null;
  email?: string | null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    return {
      id: payload.sub,
      storeId: payload.storeId,
      role: payload.role,
      username: payload.username,
      email: payload.email,
    };
  }
}
