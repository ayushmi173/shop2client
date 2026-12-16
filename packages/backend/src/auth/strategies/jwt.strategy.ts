import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../../config';
import { AuthService } from '../services/auth.service';
import { setRequestUser } from '../../common/context/request-context';

interface JwtPayload {
  sub: string;
  phone?: string;
  role: string;
  iat: number;
  exp: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService, private authService: AuthService) {
    super({
      // Bearer header everywhere, except media paths that browsers/mobiles
      // load via <img>/<audio> (which cannot set headers): those also accept
      // ?access_token=... The query-token branch is hard-scoped to the
      // uploads document/voice routes so tokens are never accepted in URLs
      // for ordinary API calls.
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: { url?: string; query?: { access_token?: string } }) => {
          const url = req?.url ?? '';
          const isMediaPath =
            url.includes('/uploads/documents/') ||
            url.includes('/uploads/voice/');
          if (!isMediaPath) return null;
          const token = req.query?.access_token;
          return typeof token === 'string' && token ? token : null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get(ENV.JWT_SECRET_KEY),
    });
  }

  async validate(payload: JwtPayload) {
    let user = await this.authService.validateUser({
      sub: payload.sub,
      phone: payload.phone,
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // The token is signed with the role at issue time, while the user record is
    // served from a short-lived cache. If they disagree the cache is stale (for
    // example right after a promotion to WORKER), so drop it and re-read rather
    // than rejecting a valid token with 403.
    if (payload.role && user.role !== payload.role) {
      await this.authService.invalidateUserCache(user.id);
      user = (await this.authService.getUserById(user.id)) ?? user;
    }

    if (user.isBlocked || user.deletedAt) {
      throw new UnauthorizedException('Account has been blocked');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is not active');
    }

    // Add the user to the request context so later log lines show it.
    setRequestUser(user.id, user.role);

    return user;
  }
}
