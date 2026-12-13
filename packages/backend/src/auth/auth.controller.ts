import {
  Controller,
  Post,
  Get,
  Put,
  Patch,
  Delete,
  Body,
  HttpCode,
  HttpStatus,
  Param,
  Query,
  Res,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { z } from 'zod';
import { AuthService, OAuthService } from './services';
import {
  SendOtpSchema,
  VerifyOtpSchema,
  VerifyMsg91WidgetSchema,
  RegisterSchema,
  RegisterWorkerSchema,
  UpdateProfileSchema,
  RefreshTokenSchema,
  OAuthExchangeSchema,
  OAuthProviderSchema,
  PasswordSignupSchema,
  PasswordLoginSchema,
} from './dto';
import type {
  SendOtpDto,
  VerifyOtpDto,
  VerifyMsg91WidgetDto,
  RegisterDto,
  RegisterWorkerDto,
  UpdateProfileDto,
  RefreshTokenDto,
  OAuthExchangeDto,
  OAuthProvider,
  PasswordSignupDto,
  PasswordLoginDto,
} from './dto';
import { ZodValidate } from '../common/pipes';
import { Public, CurrentUser } from '../common/decorators';
import { User } from '@prisma/client';

@ApiTags('auth')
@Controller('api/v1/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly oauthService: OAuthService,
  ) {}

  @Public()
  @Post('otp/send')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send OTP to phone number' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async sendOtp(@Body(ZodValidate(SendOtpSchema)) dto: SendOtpDto) {
    const result = await this.authService.requestOtp(
      dto.phone,
      dto.channel,
      dto.mode,
    );
    return {
      success: true,
      message: 'OTP sent successfully',
      data: result,
    };
  }

  @Public()
  @Post('password/signup')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Sign up with mobile/email and password' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({
    status: 409,
    description: 'Mobile number or email already registered',
  })
  async passwordSignup(
    @Body(ZodValidate(PasswordSignupSchema)) dto: PasswordSignupDto,
  ) {
    const result = await this.authService.passwordSignup(dto);
    return {
      success: true,
      message: 'Registration successful',
      data: result,
    };
  }

  @Public()
  @Post('password/login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in with mobile/email and password' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async passwordLogin(
    @Body(ZodValidate(PasswordLoginSchema)) dto: PasswordLoginDto,
  ) {
    const result = await this.authService.passwordLogin(dto);
    return {
      success: true,
      message: 'Login successful',
      data: result,
    };
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify OTP and login/register' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP' })
  async verifyOtp(@Body(ZodValidate(VerifyOtpSchema)) dto: VerifyOtpDto) {
    const result = await this.authService.verifyOtpAndLogin(dto);
    return {
      success: true,
      message: result.isNewUser
        ? 'Registration successful'
        : 'Login successful',
      data: result,
    };
  }

  @Public()
  @Post('otp/msg91/verify')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify MSG91 widget access token and login/register',
  })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired access token' })
  async verifyMsg91Widget(
    @Body(ZodValidate(VerifyMsg91WidgetSchema)) dto: VerifyMsg91WidgetDto,
  ) {
    const result = await this.authService.verifyMsg91WidgetToken(dto);
    return {
      success: true,
      message: result.isNewUser
        ? 'Registration successful'
        : 'Login successful',
      data: result,
    };
  }

  @Public()
  @Get('oauth/providers')
  @ApiOperation({ summary: 'List configured social sign-in providers' })
  getOAuthProviders() {
    return {
      success: true,
      data: this.oauthService.getConfiguredProviders(),
    };
  }

  @Public()
  @Get('oauth/:provider')
  @ApiOperation({ summary: 'Start Google/Facebook sign-in' })
  async startOAuth(
    @Param('provider') providerParam: string,
    @Query('redirect_uri') redirectUri: string | undefined,
    @Query('returnTo') returnTo: string | undefined,
    @Res() res: Response,
  ) {
    const provider = this.parseProvider(providerParam);
    try {
      const url = await this.oauthService.createAuthorizationUrl(provider, {
        redirectUri,
        returnTo,
      });
      return res.redirect(url);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        const target = await this.oauthService.resolveErrorRedirect(
          provider,
          undefined,
          redirectUri,
        );
        const redirect = new URL(target);
        redirect.searchParams.set('error', 'provider_not_configured');
        redirect.searchParams.set('provider', provider);
        return res.redirect(redirect.toString());
      }
      throw error;
    }
  }

  @Public()
  @Get('oauth/:provider/callback')
  @ApiOperation({ summary: 'Google/Facebook OAuth callback' })
  async oauthCallback(
    @Param('provider') providerParam: string,
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') providerError: string | undefined,
    @Query('error_description') errorDescription: string | undefined,
    @Query('redirect_uri') redirectUri: string | undefined,
    @Res() res: Response,
  ) {
    const provider = this.parseProvider(providerParam);

    if (providerError) {
      const target = await this.oauthService.resolveErrorRedirect(
        provider,
        state,
        redirectUri,
      );
      const redirect = new URL(target);
      redirect.searchParams.set(
        'error',
        providerError === 'access_denied' ? 'access_denied' : 'oauth_failed',
      );
      if (errorDescription) {
        redirect.searchParams.set(
          'error_description',
          errorDescription.slice(0, 200),
        );
      }
      return res.redirect(redirect.toString());
    }

    try {
      const result = await this.oauthService.handleCallback(
        provider,
        code,
        state,
      );
      const redirect = new URL(result.redirectUri);
      redirect.searchParams.set('code', result.exchangeCode);
      return res.redirect(redirect.toString());
    } catch {
      // Never dump raw provider/API errors in a browser redirect. The callback
      // page turns this into a friendly "try again" screen.
      const target = await this.oauthService.resolveErrorRedirect(
        provider,
        state,
        redirectUri,
      );
      const redirect = new URL(target);
      redirect.searchParams.set('error', 'oauth_failed');
      return res.redirect(redirect.toString());
    }
  }

  @Public()
  @Post('oauth/exchange')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange a one-time OAuth code for tokens' })
  @ApiResponse({ status: 200, description: 'Signed in successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired code' })
  async exchangeOAuthCode(
    @Body(ZodValidate(OAuthExchangeSchema)) dto: OAuthExchangeDto,
  ) {
    const result = await this.oauthService.exchangeCode(dto.code);
    return {
      success: true,
      message: 'Signed in successfully',
      data: result,
    };
  }

  private parseProvider(value: string): OAuthProvider {
    const parsed = OAuthProviderSchema.safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException('Unsupported sign-in provider');
    }
    return parsed.data;
  }

  @Post('register/complete')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Complete user registration' })
  @ApiResponse({ status: 200, description: 'Registration completed' })
  async completeRegistration(
    @CurrentUser() user: User,
    @Body(ZodValidate(RegisterSchema)) dto: RegisterDto,
  ) {
    const result = await this.authService.completeRegistration(user.id, dto);
    return {
      success: true,
      message: 'Registration completed',
      data: result,
    };
  }

  @Post('register/worker')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register as a worker' })
  @ApiResponse({ status: 200, description: 'Worker registration completed' })
  async registerWorker(
    @CurrentUser() user: User,
    @Body(ZodValidate(RegisterWorkerSchema)) dto: RegisterWorkerDto,
  ) {
    const result = await this.authService.registerWorker(user.id, dto);
    return {
      success: true,
      message: 'Worker registration completed',
      data: result,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Tokens refreshed' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refreshToken(
    @Body(ZodValidate(RefreshTokenSchema)) dto: RefreshTokenDto,
  ) {
    const tokens = await this.authService.refreshTokens(dto.refreshToken);
    return {
      success: true,
      message: 'Tokens refreshed',
      data: tokens,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout user' })
  @ApiResponse({ status: 200, description: 'Logged out successfully' })
  async logout(
    @CurrentUser() user: User,
    @Body() body?: { refreshToken?: string },
  ) {
    await this.authService.logout(user.id, body?.refreshToken);
    return {
      success: true,
      message: 'Logged out successfully',
    };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user' })
  @ApiResponse({ status: 200, description: 'Current user data' })
  async getMe(@CurrentUser() user: User) {
    const fullUser = await this.authService.getUserById(user.id);
    return {
      success: true,
      data: fullUser,
    };
  }

  @Put('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  async updateProfile(
    @CurrentUser() user: User,
    @Body(ZodValidate(UpdateProfileSchema)) dto: UpdateProfileDto,
  ) {
    const updated = await this.authService.updateProfile(user.id, dto);
    return {
      success: true,
      message: 'Profile updated successfully',
      data: updated,
    };
  }

  @Get('addresses')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List saved addresses for current user' })
  async getAddresses(@CurrentUser() user: User) {
    const data = await this.authService.getSavedAddresses(user.id);
    return { success: true, data };
  }

  @Post('addresses')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save a labeled address (Home, Office, etc.)' })
  async addAddress(
    @CurrentUser() user: User,
    @Body(
      ZodValidate(
        z.object({
          label: z.string().min(1).max(40),
          address: z.string().min(1).max(300),
          latitude: z.number().optional(),
          longitude: z.number().optional(),
          isDefault: z.boolean().optional(),
        }),
      ),
    )
    body: {
      label: string;
      address: string;
      latitude?: number;
      longitude?: number;
      isDefault?: boolean;
    },
  ) {
    const data = await this.authService.addSavedAddress(user.id, body);
    return { success: true, message: 'Address saved', data };
  }

  @Patch('addresses/:id/default')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set a saved address as default' })
  async setDefaultAddress(@CurrentUser() user: User, @Param('id') id: string) {
    const data = await this.authService.setDefaultSavedAddress(user.id, id);
    return { success: true, message: 'Default address updated', data };
  }

  @Delete('addresses/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a saved address' })
  async deleteAddress(@CurrentUser() user: User, @Param('id') id: string) {
    await this.authService.deleteSavedAddress(user.id, id);
    return { success: true, message: 'Address removed' };
  }
}
