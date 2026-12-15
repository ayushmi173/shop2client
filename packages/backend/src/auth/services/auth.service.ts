import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
import { PrismaService } from '../../prisma';
import { CacheStore, RedisKeys, RedisService } from '../../redis';
import { OtpService } from './otp.service';
import {
  RegisterDto,
  RegisterWorkerDto,
  UpdateProfileDto,
  AuthResponse,
  AuthTokens,
  VerifyOtpDto,
  VerifyMsg91WidgetDto,
  PasswordSignupDto,
  PasswordLoginDto,
} from '../dto';
import { Prisma, User, UserRole, VerificationStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { ErrorCodes } from '../../common';
import {
  optimizeDataUrlImage,
  optimizeDataUrlImages,
} from '../../common/images/image-optimizer';
import type { OAuthProfile } from './oauth.service';
import { createLogger } from '../../common/logger/app-logger';
import { loggedFetch } from '../../common/logger/external-request';
import { logStep, logSuccess } from '../../common/logger/trace-context';
import { Trace } from '../../common/logger/trace.decorator';

@Injectable()
export class AuthService {
  private readonly logger = createLogger(AuthService.name);
  private readonly accessTokenExpiry: string;
  private readonly refreshTokenExpiry: string;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private cacheStore: CacheStore,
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
  @Trace('Requesting a login OTP for a phone number')
  async requestOtp(
    phone: string,
    channel: 'sms' | 'whatsapp' = 'sms',
    mode?: 'login' | 'signup',
  ) {
    if (mode === 'signup') {
      const existing = await this.prisma.user.findUnique({
        where: { phone },
        select: { id: true, deletedAt: true },
      });
      if (existing && !existing.deletedAt) {
        throw new ConflictException({
          code: ErrorCodes.CONFLICT,
          message:
            'This mobile number is already registered. Please log in instead.',
        });
      }
    }
    return this.otpService.sendOtp(phone, channel);
  }

  private getPasswordEncryptionKey(): Buffer {
    const rawKey =
      this.config.get<string>('PASSWORD_ENCRYPTION_KEY') ||
      this.config.get<string>('JWT_SECRET_KEY') ||
      this.config.get<string>('JWT_SECRET');
    if (!rawKey) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        throw new Error(
          'PASSWORD_ENCRYPTION_KEY or JWT_SECRET_KEY must be set in production',
        );
      }
      return createHash('sha256')
        .update('mistripe-password-encryption-key')
        .digest();
    }
    return createHash('sha256').update(rawKey).digest();
  }

  /**
   * Hashes the plaintext password with bcrypt and encrypts the resulting hash
   * using AES-256-GCM so stored values follow an encrypted key format.
   */
  private async hashAndEncryptPassword(plainPassword: string): Promise<string> {
    const bcryptHash = await bcrypt.hash(plainPassword, 12);
    const iv = randomBytes(12);
    const cipher = createCipheriv(
      'aes-256-gcm',
      this.getPasswordEncryptionKey(),
      iv,
    );
    const encrypted = Buffer.concat([
      cipher.update(bcryptHash, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `enc:v1:${iv.toString('hex')}:${tag.toString(
      'hex',
    )}:${encrypted.toString('hex')}`;
  }

  private async verifyStoredPassword(
    plainPassword: string,
    stored: string,
  ): Promise<boolean> {
    let hashToVerify = stored;
    if (stored.startsWith('enc:v1:')) {
      const parts = stored.split(':');
      if (parts.length !== 5) return false;
      const [, , ivHex, tagHex, cipherHex] = parts;
      try {
        const decipher = createDecipheriv(
          'aes-256-gcm',
          this.getPasswordEncryptionKey(),
          Buffer.from(ivHex, 'hex'),
        );
        decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
        const decrypted = Buffer.concat([
          decipher.update(Buffer.from(cipherHex, 'hex')),
          decipher.final(),
        ]);
        hashToVerify = decrypted.toString('utf8');
      } catch {
        return false;
      }
    }
    return bcrypt.compare(plainPassword, hashToVerify);
  }

  private normalizeIdentifierPhone(raw: string): string | null {
    const trimmed = raw.trim();
    if (trimmed.includes('@')) return null;
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 10) return `+91${digits}`;
    if (digits.length >= 7 && digits.length <= 15) {
      return trimmed.startsWith('+') ? `+${digits}` : `+${digits}`;
    }
    return null;
  }

  private assertAccountActive(user: User) {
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
  }

  /**
   * Sign up with mobile/email + password. Rejects already-registered phone or email.
   */
  @Trace('Signing up with mobile number or email and password')
  async passwordSignup(dto: PasswordSignupDto): Promise<AuthResponse> {
    if (dto.phone) {
      const existingPhone = await this.prisma.user.findUnique({
        where: { phone: dto.phone },
        select: { id: true },
      });
      if (existingPhone) {
        throw new ConflictException({
          code: ErrorCodes.CONFLICT,
          message:
            'This mobile number is already registered. Please log in instead.',
        });
      }
    }

    if (dto.email) {
      const existingEmail = await this.prisma.user.findUnique({
        where: { email: dto.email },
        select: { id: true },
      });
      if (existingEmail) {
        throw new ConflictException({
          code: ErrorCodes.CONFLICT,
          message:
            'This email address is already registered. Please log in instead.',
        });
      }
    }

    const passwordHash = await this.hashAndEncryptPassword(dto.password);
    const user = await this.prisma.user.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName || null,
        phone: dto.phone ?? null,
        email: dto.email ?? null,
        passwordHash,
        role: dto.role === 'WORKER' ? UserRole.WORKER : UserRole.USER,
        lastLoginAt: new Date(),
      },
    });

    const tokens = await this.generateTokens(user);
    this.logger.log(
      `Password signup success user=${user.id} role=${user.role}`,
    );

    return {
      user: this.sanitizeUser(user),
      tokens,
      isNewUser: true,
    };
  }

  /**
   * Log in with mobile number or email + password.
   */
  @Trace('Logging in with mobile number or email and password')
  async passwordLogin(dto: PasswordLoginDto): Promise<AuthResponse> {
    const trimmed = dto.identifier.trim();
    const isEmail = trimmed.includes('@');
    const normalizedPhone = isEmail
      ? null
      : this.normalizeIdentifierPhone(trimmed);

    const user = isEmail
      ? await this.prisma.user.findUnique({
          where: { email: trimmed.toLowerCase() },
        })
      : normalizedPhone
        ? await this.prisma.user.findUnique({
            where: { phone: normalizedPhone },
          })
        : null;

    if (!user || !user.passwordHash) {
      this.logger.warn(
        `Password login failed: no account with a password for ${
          isEmail ? 'the given email' : 'the given phone number'
        }`,
      );
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Invalid mobile number/email or password',
      });
    }

    const valid = await this.verifyStoredPassword(
      dto.password,
      user.passwordHash,
    );
    if (!valid) {
      this.logger.warn(
        `Password login failed for user ${user.id}: wrong password`,
      );
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Invalid mobile number/email or password',
      });
    }

    this.assertAccountActive(user);

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.generateTokens(updated);
    this.logger.log(
      `Password login success user=${updated.id} role=${updated.role}`,
    );

    return {
      user: this.sanitizeUser(updated),
      tokens,
      isNewUser: false,
    };
  }

  /**
   * Verify OTP and login/register user
   */
  @Trace('Checking the OTP and logging the user in')
  async verifyOtpAndLogin(dto: VerifyOtpDto): Promise<AuthResponse> {
    // Verify OTP
    await this.otpService.verifyOtp(dto.phone, dto.otp);
    return this.loginOrRegisterVerifiedPhone(dto.phone);
  }

  /**
   * Verify MSG91 OTP widget access-token on the server and issue app tokens.
   */
  @Trace('Checking the MSG91 widget token and logging the user in')
  async verifyMsg91WidgetToken(
    dto: VerifyMsg91WidgetDto,
  ): Promise<AuthResponse> {
    const authkey = this.config.get<string>('MSG91_AUTHKEY');
    logStep('validate_msg91_config', { configured: Boolean(authkey) });

    if (!authkey) {
      throw new ServiceUnavailableException({
        code: 'MSG91_NOT_CONFIGURED',
        message: 'MSG91_AUTHKEY is not configured on the server',
      });
    }

    logStep('verify_msg91_access_token', {
      phoneProvided: Boolean(dto.phone),
    });
    const response = await loggedFetch({
      provider: 'msg91',
      operation: 'widget.verifyAccessToken',
      url: 'https://control.msg91.com/api/v5/widget/verifyAccessToken',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authkey,
          'access-token': dto.accessToken,
        }),
      },
      logger: this.logger,
      context: AuthService.name,
    });

    const data = (await response.json().catch(() => ({}))) as {
      type?: string;
      message?: string;
    };

    logStep('parse_msg91_response', {
      status: response.status,
      success: response.ok && data?.type === 'success',
    });

    if (!response.ok || data?.type !== 'success') {
      throw new UnauthorizedException({
        code: 'MSG91_VERIFICATION_FAILED',
        message: data?.message || 'OTP verification failed',
      });
    }

    const rawPhone = dto.phone?.trim() || data?.message?.trim() || '';
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      throw new BadRequestException({
        code: 'INVALID_PHONE',
        message: 'Verified phone number is required',
      });
    }

    const normalizedPhone =
      digits.length === 10 ? `+91${digits}` : `+${digits}`;

    logStep('resolve_verified_phone', { phoneDigits: digits.length });
    return this.loginOrRegisterVerifiedPhone(normalizedPhone);
  }

  private async loginOrRegisterVerifiedPhone(
    phone: string,
  ): Promise<AuthResponse> {
    logStep('lookup_user_by_phone');
    // Find or create user
    let user = await this.prisma.user.findUnique({
      where: { phone },
    });

    const isNewUser = !user;

    if (!user) {
      // Create new user with temporary data
      user = await this.prisma.user.create({
        data: {
          phone,
          phoneVerified: true,
          firstName: '',
          role: UserRole.USER,
        },
      });
      logStep('create_user', { userId: user.id, role: user.role });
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
      logStep('update_user_login', { userId: user.id, role: user.role });
    }

    // Generate tokens
    logStep('generate_tokens', { userId: user.id, role: user.role });
    const tokens = await this.generateTokens(user);

    logSuccess(
      'Verified phone login completed',
      { userId: user.id, role: user.role, isNewUser },
      'info',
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
  @Trace('Finishing the user profile after signup')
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
  @Trace('Registering the user as a worker')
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

    // The role switch, location, worker profile, documents and professions form
    // one registration: a failure halfway must not leave a WORKER account with a
    // stale USER-era profile or partial documents.
    const emailChanged =
      dto.email !== undefined && dto.email !== currentUser?.email;
    let user: User;
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
          where: { id: userId },
          data: {
            firstName: dto.firstName,
            lastName: dto.lastName,
            email: dto.email,
            ...(emailChanged ? { emailVerified: false } : {}),
            // Use the live selfie captured during registration as the profile photo.
            ...((selfieImage ?? avatarUrl)
              ? { avatarUrl: selfieImage ?? avatarUrl }
              : {}),
            role: UserRole.WORKER,
          },
        });

        await tx.location.upsert({
          where: { userId: updatedUser.id },
          update: {
            latitude: dto.latitude,
            longitude: dto.longitude,
            city: dto.city,
            state: dto.state,
            address: dto.address,
          },
          create: {
            userId: updatedUser.id,
            latitude: dto.latitude,
            longitude: dto.longitude,
            city: dto.city,
            state: dto.state,
            address: dto.address,
          },
        });

        // Create (or refresh) the worker profile so retries are idempotent.
        const workerProfile = await tx.workerProfile.upsert({
          where: { userId: updatedUser.id },
          update: {
            bio: dto.bio,
            experience: dto.experience,
            serviceRadius: dto.serviceRadius,
            hourlyRate: dto.hourlyRate,
            verificationStatus: VerificationStatus.PENDING,
          },
          create: {
            userId: updatedUser.id,
            bio: dto.bio,
            experience: dto.experience,
            serviceRadius: dto.serviceRadius,
            hourlyRate: dto.hourlyRate,
            verificationStatus: VerificationStatus.PENDING,
          },
        });

        if (documents.length > 0) {
          const docTypes = documents.map((d) => d.type);
          await tx.workerDocument.deleteMany({
            where: {
              workerId: workerProfile.id,
              documentType: { in: docTypes as any },
            },
          });

          await tx.workerDocument.createMany({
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
        await tx.workerProfession.deleteMany({
          where: { workerId: workerProfile.id },
        });

        await tx.workerProfession.createMany({
          data: dto.professionIds.map((professionId, index) => ({
            workerId: workerProfile.id,
            professionId,
            isPrimary: index === 0,
          })),
        });

        return updatedUser;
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

    // Add worker to geo index in Redis only after the registration committed.
    await this.redis.geoAdd(
      RedisKeys.workersGeo,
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
  @Trace('Finding the account for a social login')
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

      // Refresh the user and the provider link together: a partial update would
      // leave the account and its OAuth identity out of sync.
      const user = await this.prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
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

        await tx.oAuthAccount.update({
          where: { id: account.id },
          data: {
            email: profile.email ?? account.email,
            displayName: profile.displayName ?? account.displayName,
            avatarUrl: profile.avatarUrl ?? account.avatarUrl,
          },
        });

        return updatedUser;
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

        // Link the provider and update the user in one transaction so we never
        // end up with an OAuth link pointing at a user whose flags were not set.
        const user = await this.prisma.$transaction(async (tx) => {
          const updatedUser = await tx.user.update({
            where: { id: existing.id },
            data: {
              lastLoginAt: new Date(),
              emailVerified: true,
              avatarUrl: existing.avatarUrl ?? profile.avatarUrl,
            },
          });

          await tx.oAuthAccount.create({
            data: {
              userId: existing.id,
              provider: profile.provider,
              providerAccountId: profile.providerAccountId,
              email: profile.email,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
            },
          });

          return updatedUser;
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
  @Trace('Building the login response with new tokens')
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
  @Trace('Updating the profile of the signed-in user')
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

    await this.cacheStore.invalidateUser(userId);
    await this.cacheStore.invalidateWorkers();

    this.logger.log(`Profile updated for user ${userId}`);

    return this.sanitizeUser(user);
  }

  /**
   * Refresh access token
   */
  @Trace('Exchanging a refresh token for a new token pair')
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

    // Revoke the presented token and store the replacement atomically so a
    // failure while minting tokens cannot log the user out completely. The
    // conditional update keeps concurrent refreshes from both rotating.
    const tokens = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: tokenRecord.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count === 0) {
        throw new UnauthorizedException('Refresh token has already been used');
      }

      return this.generateTokens(tokenRecord.user, tx);
    });
    this.logger.debug(`Refresh token rotated for user ${tokenRecord.userId}`);
    return tokens;
  }

  /**
   * Logout user
   */
  @Trace('Logging the user out and revoking tokens')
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
    await this.cacheStore.invalidateUser(userId);

    this.logger.log(
      `Logout user=${userId} scope=${
        refreshToken ? 'single-token' : 'all-tokens'
      }`,
    );
  }

  /**
   * Get user by ID
   */
  @Trace('Getting the user record from the ID')
  async getUserById(userId: string): Promise<User | null> {
    // Try cache first
    const cached = await this.cacheStore.getUser<User>(userId);
    if (cached) return cached;

    this.logger.debug(`User ${userId} is not cached, reading the database`);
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

    if (!user) {
      this.logger.warn(`No user found for ID ${userId}`);
      return null;
    }

    // Cache for 5 minutes
    await this.cacheStore.setUser(userId, user, 300);
    this.logger.debug(
      `Read user ${userId} from the database (role ${user.role}) and cached it for 5 minutes`,
    );

    return user;
  }

  /**
   * Validate user for JWT strategy
   */
  @Trace('Checking the JWT user and loading the account')
  async validateUser(payload: {
    sub: string;
    phone?: string | null;
  }): Promise<User | null> {
    const user = await this.getUserById(payload.sub);
    if (!user) {
      this.logger.warn(`JWT check failed: user ${payload.sub} does not exist`);
      return null;
    }
    return user;
  }

  /**
   * Drop the cached user record. The JWT strategy reads the user through that
   * cache, so leaving it stale serves the old role/name for up to 5 minutes.
   */
  @Trace('Clearing the cached user record')
  async invalidateUserCache(userId: string) {
    await this.cacheStore.invalidateUser(userId);
  }

  /**
   * Generate access and refresh tokens
   */
  private async generateTokens(
    user: User,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<AuthTokens> {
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

    // Store refresh token (inside the caller's transaction when provided).
    await client.refreshToken.create({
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
    const existingCount = await this.prisma.savedAddress.count({
      where: { userId },
    });
    const shouldBeDefault = Boolean(body.isDefault) || existingCount === 0;

    // Clearing the previous default and inserting the new address must be one
    // unit, otherwise the user can be left with no default address at all.
    return this.prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.savedAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.savedAddress.create({
        data: {
          userId,
          label,
          address,
          latitude:
            typeof body.latitude === 'number' && Number.isFinite(body.latitude)
              ? body.latitude
              : null,
          longitude:
            typeof body.longitude === 'number' &&
            Number.isFinite(body.longitude)
              ? body.longitude
              : null,
          isDefault: shouldBeDefault,
        },
      });
    });
  }

  async setDefaultSavedAddress(userId: string, addressId: string) {
    const existing = await this.prisma.savedAddress.findFirst({
      where: { id: addressId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Saved address not found');
    }
    const [, updated] = await this.prisma.$transaction([
      this.prisma.savedAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      }),
      this.prisma.savedAddress.update({
        where: { id: addressId },
        data: { isDefault: true },
      }),
    ]);
    return updated;
  }

  async deleteSavedAddress(userId: string, addressId: string) {
    const existing = await this.prisma.savedAddress.findFirst({
      where: { id: addressId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Saved address not found');
    }
    // Deleting a default address and promoting the next one must be atomic so a
    // failed promotion does not leave the user without any default.
    await this.prisma.$transaction(async (tx) => {
      await tx.savedAddress.delete({ where: { id: addressId } });
      if (existing.isDefault) {
        const next = await tx.savedAddress.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
        if (next) {
          await tx.savedAddress.update({
            where: { id: next.id },
            data: { isDefault: true },
          });
        }
      }
    });
  }
}
