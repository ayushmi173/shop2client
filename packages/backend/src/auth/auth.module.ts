import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ENV } from '../config';
import { NotificationsModule } from '../notifications';
import { AuthController } from './auth.controller';
import { AuthService, OtpService, OAuthService } from './services';
import { JwtStrategy } from './strategies';

@Module({
  imports: [
    NotificationsModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get(ENV.JWT_SECRET_KEY),
        signOptions: {
          expiresIn: configService.get(ENV.JWT_ACCESS_TOKEN_EXPIRY, '15m'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, OtpService, OAuthService, JwtStrategy],
  exports: [AuthService, OAuthService, JwtStrategy, PassportModule],
})
export class AuthModule {}
