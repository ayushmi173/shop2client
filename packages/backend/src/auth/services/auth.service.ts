import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma';
import { RedisService } from '../../redis';
import { OtpService } from './otp.service';
import {
  RegisterDto,
  RegisterWorkerDto,
  UpdateProfileDto,
  AuthResponse,
  AuthTokens,
  VerifyOtpDto,
} from '../dto';
import { User, UserRole, VerificationStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { ErrorCodes } from '../../common';
import {
  optimizeDataUrlImage,
  optimizeDataUrlImages,
} from '../../common/images/image-optimizer';
import type { OAuthProfile } from './oauth.service';
import { createLogger } from '../../common/logger/app-logger';
import { Trace } from '../../common/logger/trace.decorator';

@Injectable()
export class AuthService {
  private readonly logger = createLogger(AuthService.name);
  private readonly accessTokenExpiry: string;
  private readonly refreshTokenExpiry: string;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private jwt: JwtService,
    private config: ConfigService,
    private otpService: OtpService,
  ) {
    this.accessTokenExpiry = this.config.get('JWT_ACCESS_TOKEN_EXPIRY', '15m');
    this.refreshTokenExpiry = this.config.get(
      'JWT_REFRESH_TOKEN_EXPIRY',
      '60d',
    );
  }

  /**
   * Request OTP for login/registration
   */
  @Trace()
  async requestOtp(phone: string, channel: 'sms' | 'whatsapp' = 'sms') {
    return this.otpService.sendOtp(phone, channel);
  }

  /**
   * Verify OTP and login/register user
   */
  @Trace()
  async verifyOtpAndLogin(dto: VerifyOtpDto): Promise<AuthResponse> {
    // Verify OTP
    await this.otpService.verifyOtp(dto.phone, dto.otp);

    // Find or create user
    let user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    const isNewUser = !user;

    if (!user) {
      // Create new user with temporary data
      user = await this.prisma.user.create({
        data: {
          phone: dto.phone,
          phoneVerified: true,
          firstName: '',
          role: UserRole.USER,
        },
      });
    } else {
      if (user.deletedAt || !user.isActive) {
        throw new UnauthorizedException({
          code: ErrorCodes.USER_BLOCKED,
          message: 'This account is no longer active',
        });
      }

      if (user.isBlocked) {
        throw new UnauthorizedException({
          code: ErrorCodes.USER_BLOCKED,
          message: user.blockedReason || 'Your account has been blocked',
        });
      }

      // Update existing user
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          phoneVerified: true,
          lastLoginAt: new Date(),
        },
      });
    }

    // Generate tokens
    const tokens = await this.generateTokens(user);

    this.logger.log(
      `OTP login success user=${user.id} role=${user.role} newUser=${isNewUser}`,
    );

    return {
      user: this.sanitizeUser(user),
      tokens,
      isNewUser,
    };
  }

  /**
   * Complete user registration
   */
  @Trace()
  async completeRegistration(
    userId: string,
    dto: RegisterDto,
  ): Promise<AuthResponse> {
    let user: User;
    try {
      const existing = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, emailVerified: true },
      });
      const emailChanged =
        dto.email !== undefined && dto.email !== existing?.email;

      user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email,
          ...(emailChanged ? { emailVerified: false } : {}),
          avatarUrl: await optimizeDataUrlImage(dto.avatarUrl, 'avatar'),
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException('This email address is already in use');
      }
      throw error;
    }

    await this.invalidateUserCache(user.id);

    const tokens = await this.generateTokens(user);

    this.logger.log(`Registration completed for user ${user.id}`);

    return {
      user: this.sanitizeUser(user),
      tokens,
      isNewUser: false,
    };
  }

  /**
   * Register as worker
   */
  @Trace()
  async registerWorker(
    userId: string,
    dto: RegisterWorkerDto,
  ): Promise<AuthResponse> {
    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, email: true },
    });
    if (currentUser?.role === UserRole.ADMIN) {
      throw new ForbiddenException(
        'Administrator accounts cannot register as workers',
      );
    }

    // Re-encode the captured images before anything is stored: the client sends
    // full-resolution camera/base64 images and Postgres should never hold those.
    const [selfieImage, aadhaarFrontImage, aadhaarBackImage, avatarUrl] =
      await optimizeDataUrlImages([
        { value: dto.verification?.selfieImage, kind: 'avatar' },
        { value: dto.verification?.aadhaarFrontImage, kind: 'document' },
        { value: dto.verification?.aadhaarBackImage, kind: 'document' },
        { value: dto.avatarUrl, kind: 'avatar' },
      ]);

    // Update user to WORKER role
    const emailChanged =
      dto.email !== undefined && dto.email !== currentUser?.email;
    let user: User;
    try {
      user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email,
          ...(emailChanged ? { emailVerified: false } : {}),
          // Use the live selfie captured during registration as the profile photo.
          ...(selfieImage ?? avatarUrl
            ? { avatarUrl: selfieImage ?? avatarUrl }
            : {}),
          role: UserRole.WORKER,
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException('This email address is already in use');
      }
      throw error;
    }

    // Freshly promoted WORKERs would otherwise keep hitting worker-only routes
    // with the cached USER role for the rest of the cache TTL.
    await this.invalidateUserCache(user.id);

    // Create location
    await this.prisma.location.upsert({
      where: { userId: user.id },
      update: {
        latitude: dto.latitude,
        longitude: dto.longitude,
        city: dto.city,
        state: dto.state,
        address: dto.address,
      },
      create: {
        userId: user.id,
        latitude: dto.latitude,
        longitude: dto.longitude,
        city: dto.city,
        state: dto.state,
        address: dto.address,
      },
    });

    // Create (or refresh) the worker profile so retries are idempotent.
    const workerProfile = await this.prisma.workerProfile.upsert({
      where: { userId: user.id },
      update: {
        bio: dto.bio,
        experience: dto.experience,
        serviceRadius: dto.serviceRadius,
        hourlyRate: dto.hourlyRate,
        verificationStatus: VerificationStatus.PENDING,
      },
      create: {
        userId: user.id,
        bio: dto.bio,
        experience: dto.experience,
        serviceRadius: dto.serviceRadius,
        hourlyRate: dto.hourlyRate,
        verificationStatus: VerificationStatus.PENDING,
      },
    });

    // Persist verification documents that were uploaded by the client.
    const verification = dto.verification;
    const documents = [
      { type: 'SELFIE', category: 'IDENTITY', url: selfieImage },
      {
        type: 'AADHAAR_FRONT',
        category: 'IDENTITY',
        url: aadhaarFrontImage,
        aadhaarNumber: verification?.aadhaarNumber,
      },
      { type: 'AADHAAR_BACK', category: 'IDENTITY', url: aadhaarBackImage },
    ].filter(
      (
        doc,
      ): doc is {
        type: string;
        category: string;
        url: string;
        aadhaarNumber?: string;
      } => Boolean(doc.url),
    );

    if (documents.length > 0) {
      const docTypes = documents.map((d) => d.type);
      await this.prisma.workerDocument.deleteMany({
        where: {
          workerId: workerProfile.id,
          documentType: { in: docTypes as any },
        },
      });

      await this.prisma.workerDocument.createMany({
        data: documents.map((doc) => ({
          workerId: workerProfile.id,
          documentType: doc.type as any,
          documentCategory: doc.category as any,
          documentUrl: doc.url,
          aadhaarNumber: doc.aadhaarNumber,
        })),
      });
    }

    // Link professions (replace any previous selection on retry).
    await this.prisma.workerProfession.deleteMany({
      where: { workerId: workerProfile.id },
    });

    await this.prisma.workerProfession.createMany({
      data: dto.professionIds.map((professionId, index) => ({
        workerId: workerProfile.id,
        professionId,
        isPrimary: index === 0,
      })),
    });

    // Add worker to geo index in Redis
    await this.redis.geoAdd(
      'workers:geo',
      dto.longitude,
      dto.latitude,
      user.id,
    );

    const tokens = await this.generateTokens(user);

    this.logger.log(
      `Worker registration completed for user ${user.id} ` +
        `(professions=${dto.professionIds.length}, documents=${documents.length})`,
    );

    return {
      user: this.sanitizeUser(user),
      tokens,
      isNewUser: false,
    };
  }

  /**
   * Find the user behind a social profile, creating or linking an account as
   * needed. No tokens are issued here: the OAuth callback redirects through a
   * short-lived one-time code, and tokens are minted only when the browser
   * exchanges that code.
   */
  @Trace()
  async findOrCreateOAuthUser(
    profile: OAuthProfile,
  ): Promise<{ user: User; isNewUser: boolean }> {
    const account = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
        },
      },
      include: { user: true },
    });

    if (account) {
      if (account.user.isBlocked || account.user.deletedAt) {
        throw new UnauthorizedException({
          code: ErrorCodes.USER_BLOCKED,
          message:
            account.user.blockedReason || 'Your account has been blocked',
        });
      }

      const user = await this.prisma.user.update({
        where: { id: account.userId },
        data: {
          lastLoginAt: new Date(),
          // Only fill gaps; never overwrite details the user has edited. An
          // unverified provider email is kept on the OAuth link only.
          email:
            account.user.email ??
            (profile.emailVerified ? profile.email : undefined),
          emailVerified:
            account.user.emailVerified ||
            Boolean(profile.email && profile.emailVerified),
          avatarUrl: account.user.avatarUrl ?? profile.avatarUrl,
        },
      });

      await this.prisma.oAuthAccount.update({
        where: { id: account.id },
        data: {
          email: profile.email ?? account.email,
          displayName: profile.displayName ?? account.displayName,
          avatarUrl: profile.avatarUrl ?? account.avatarUrl,
        },
      });

      await this.invalidateUserCache(user.id);
      this.logger.log(
        `OAuth login user=${user.id} provider=${profile.provider}`,
      );
      return { user, isNewUser: false };
    }

    // Link to an existing account ONLY if its email is already verified (prevents
    // pre-hijacking via unverified email updates).
    if (profile.email && profile.emailVerified) {
      const existing = await this.prisma.user.findUnique({
        where: { email: profile.email },
      });

      if (existing && existing.emailVerified) {
        if (existing.isBlocked || existing.deletedAt) {
          throw new UnauthorizedException({
            code: ErrorCodes.USER_BLOCKED,
            message: existing.blockedReason || 'Your account has been blocked',
          });
        }

        const user = await this.prisma.user.update({
          where: { id: existing.id },
          data: {
            lastLoginAt: new Date(),
            emailVerified: true,
            avatarUrl: existing.avatarUrl ?? profile.avatarUrl,
          },
        });

        await this.prisma.oAuthAccount.create({
          data: {
            userId: existing.id,
            provider: profile.provider,
            providerAccountId: profile.providerAccountId,
            email: profile.email,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
          },
        });

        await this.invalidateUserCache(user.id);
        this.logger.log(
          `OAuth account linked user=${user.id} provider=${profile.provider}`,
        );
        return { user, isNewUser: false };
      }
    }

    const user = await this.prisma.user.create({
      data: {
        phone: null,
        phoneVerified: false,
        // Only attach a provider email when the provider confirms it. This
        // avoids unique-email collisions and account-takeover attempts.
        email: profile.emailVerified ? profile.email : undefined,
        emailVerified: Boolean(profile.email && profile.emailVerified),
        firstName: profile.firstName || 'MistriPe user',
        lastName: profile.lastName,
        avatarUrl: profile.avatarUrl,
        lastLoginAt: new Date(),
        role: UserRole.USER,
        oauthAccounts: {
          create: {
            provider: profile.provider,
            providerAccountId: profile.providerAccountId,
            email: profile.email,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
          },
        },
      },
    });

    this.logger.log(
      `OAuth signup user=${user.id} provider=${profile.provider}`,
    );
    return { user, isNewUser: true };
  }

  /**
   * Build the standard auth payload (user + fresh token pair) for a user that
   * has already been resolved, e.g. from an OAuth exchange.
   */
  @Trace()
  async getAuthResponseForUser(
    user: User,
    isNewUser: boolean,
  ): Promise<AuthResponse> {
    const tokens = await this.generateTokens(user);
    return {
      user: this.sanitizeUser(user),
      tokens,
      isNewUser,
    };
  }

  /**
   * Update the current user's profile (name, email, avatar).
   */
  @Trace()
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    let user: User;
    try {
      const existing = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      const emailChanged =
        dto.email !== undefined && dto.email !== existing?.email;

      user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(dto.firstName !== undefined && { firstName: dto.firstName }),
          ...(dto.lastName !== undefined && { lastName: dto.lastName }),
          ...(dto.email !== undefined && { email: dto.email }),
          ...(emailChanged ? { emailVerified: false } : {}),
          ...(dto.avatarUrl !== undefined && {
            avatarUrl: await optimizeDataUrlImage(dto.avatarUrl, 'avatar'),
          }),
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException('This email address is already in use');
      }
      throw error;
    }

    await this.redis.del(`user:${userId}`);
    await this.redis.invalidatePattern('workers:search:*');

    this.logger.log(`Profile updated for user ${userId}`);

    return this.sanitizeUser(user);
  }

  /**
   * Refresh access token
   */
  @Trace()
  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    // Find refresh token in database
    const tokenRecord = await this.prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!tokenRecord) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (tokenRecord.revokedAt) {
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (tokenRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    if (
      tokenRecord.user.isBlocked ||
      tokenRecord.user.deletedAt ||
      !tokenRecord.user.isActive
    ) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: tokenRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('This account is no longer active');
    }

    // Atomically revoke the presented token so concurrent refresh attempts
    // cannot both rotate and mint duplicate token pairs.
    const revoked = await this.prisma.refreshToken.updateMany({
      where: { id: tokenRecord.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count === 0) {
      throw new UnauthorizedException('Refresh token has already been used');
    }

    // Generate new tokens
    const tokens = await this.generateTokens(tokenRecord.user);
    this.logger.debug(`Refresh token rotated for user ${tokenRecord.userId}`);
    return tokens;
  }

  /**
   * Logout user
   */
  @Trace()
  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      // Revoke specific token
      await this.prisma.refreshToken.updateMany({
        where: { userId, token: refreshToken },
        data: { revokedAt: new Date() },
      });
    } else {
      // Revoke all tokens for user
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    // Invalidate user cache
    await this.redis.del(`user:${userId}`);

    this.logger.log(
      `Logout user=${userId} scope=${
        refreshToken ? 'single-token' : 'all-tokens'
      }`,
    );
  }

  /**
   * Get user by ID
   */
  @Trace()
  async getUserById(userId: string): Promise<User | null> {
    // Try cache first
    const cached = await this.redis.getJson<User>(`user:${userId}`);
    if (cached) {
      return cached;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        location: true,
        workerProfile: {
          include: {
            professions: {
              include: { profession: true },
            },
          },
        },
      },
    });

    if (user) {
      // Cache for 5 minutes
      await this.redis.setJson(`user:${userId}`, user, 300);
    }

    return user;
  }

  /**
   * Validate user for JWT strategy
   */
  @Trace()
  async validateUser(payload: {
    sub: string;
    phone?: string | null;
  }): Promise<User | null> {
    return this.getUserById(payload.sub);
  }

  /**
   * Drop the cached user record. The JWT strategy reads the user through that
   * cache, so leaving it stale serves the old role/name for up to 5 minutes.
   */
  @Trace()
  async invalidateUserCache(userId: string) {
    await this.redis.del(`user:${userId}`);
  }

  /**
   * Generate access and refresh tokens
   */
  private async generateTokens(user: User): Promise<AuthTokens> {
    const payload = {
      sub: user.id,
      ...(user.phone ? { phone: user.phone } : {}),
      role: user.role,
    };

    const accessToken = this.jwt.sign(payload, {
      expiresIn: this.accessTokenExpiry,
    });

    const refreshToken = uuidv4();
    const refreshExpiresAt = this.parseExpiry(this.refreshTokenExpiry);

    // Store refresh token
    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: refreshExpiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.getExpiryInSeconds(this.accessTokenExpiry),
    };
  }

  /**
   * Parse expiry string to Date
   */
  private parseExpiry(expiry: string): Date {
    const now = new Date();
    const match = expiry.match(/^(\d+)([smhd])$/);

    if (!match) {
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // Default 7 days
    }

    const [, value, unit] = match;
    const num = parseInt(value, 10);

    switch (unit) {
      case 's':
        return new Date(now.getTime() + num * 1000);
      case 'm':
        return new Date(now.getTime() + num * 60 * 1000);
      case 'h':
        return new Date(now.getTime() + num * 60 * 60 * 1000);
      case 'd':
        return new Date(now.getTime() + num * 24 * 60 * 60 * 1000);
      default:
        return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    }
  }

  /**
   * Get expiry in seconds
   */
  private getExpiryInSeconds(expiry: string): number {
    const match = expiry.match(/^(\d+)([smhd])$/);

    if (!match) return 900; // Default 15 minutes

    const [, value, unit] = match;
    const num = parseInt(value, 10);

    switch (unit) {
      case 's':
        return num;
      case 'm':
        return num * 60;
      case 'h':
        return num * 60 * 60;
      case 'd':
        return num * 24 * 60 * 60;
      default:
        return 900;
    }
  }

  /**
   * Sanitize user for response
   */
  private sanitizeUser(user: User) {
    return {
      id: user.id,
      phone: user.phone || undefined,
      firstName: user.firstName,
      lastName: user.lastName || undefined,
      email: user.email || undefined,
      role: user.role,
      avatarUrl: user.avatarUrl || undefined,
    };
  }

  async getSavedAddresses(userId: string) {
    return this.prisma.savedAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async addSavedAddress(
    userId: string,
    body: {
      label: string;
      address: string;
      latitude?: number;
      longitude?: number;
      isDefault?: boolean;
    },
  ) {
    const label = body.label?.trim().slice(0, 40);
    const address = body.address?.trim().slice(0, 300);
    if (!label || !address) {
      throw new BadRequestException('Both label and address are required');
    }
    if (body.isDefault) {
      await this.prisma.savedAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return this.prisma.savedAddress.create({
      data: {
        userId,
        label,
        address,
        latitude:
          typeof body.latitude === 'number' && Number.isFinite(body.latitude)
            ? body.latitude
            : null,
        longitude:
          typeof body.longitude === 'number' && Number.isFinite(body.longitude)
            ? body.longitude
            : null,
        isDefault: Boolean(body.isDefault),
      },
    });
  }

  async deleteSavedAddress(userId: string, addressId: string) {
    const existing = await this.prisma.savedAddress.findFirst({
      where: { id: addressId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Saved address not found');
    }
    await this.prisma.savedAddress.delete({ where: { id: addressId } });
  }
}
