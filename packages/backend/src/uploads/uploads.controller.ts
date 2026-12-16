import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Logger,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { existsSync, mkdirSync } from 'fs';
import { ENV } from '../config';
import { basename, extname, join, resolve } from 'path';
import { v4 as uuidv4 } from 'uuid';
import type { Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma';
import {
  optimizeUploadedFile,
  type ImageKind,
} from '../common/images/image-optimizer';

export const UPLOADS_ROOT = join(process.cwd(), 'uploads');

type UploadKind = 'avatars' | 'documents' | 'voice';

function ensureUploadDir(kind: UploadKind): string {
  const dir = join(UPLOADS_ROOT, kind);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_IMAGE_EXTENSIONS: Record<string, string> = {
  '.jpg': '.jpg',
  '.jpeg': '.jpg',
  '.png': '.png',
  '.webp': '.webp',
  '.heic': '.heic',
  '.heif': '.heif',
};

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-m4a',
  'audio/m4a',
  'video/webm',
]);

const ALLOWED_AUDIO_EXTENSIONS: Record<string, string> = {
  '.webm': '.webm',
  '.m4a': '.m4a',
  '.mp4': '.mp4',
  '.mp3': '.mp3',
  '.ogg': '.ogg',
  '.wav': '.wav',
};

function buildVoiceMulterOptions() {
  const destination = ensureUploadDir('voice');
  return {
    storage: diskStorage({
      destination,
      filename: (_req: Request, file: Express.Multer.File, callback) => {
        const rawExt = extname(file.originalname).toLowerCase();
        const ext = ALLOWED_AUDIO_EXTENSIONS[rawExt] ?? '.webm';
        callback(null, `${uuidv4()}${ext}`);
      },
    }),
    limits: {
      fileSize: Number(process.env[ENV.MAX_FILE_SIZE]) || 5 * 1024 * 1024,
    },
    fileFilter: (
      _req: Request,
      file: Express.Multer.File,
      callback: (error: Error | null, acceptFile: boolean) => void,
    ) => {
      const mime = file.mimetype.split(';')[0].trim().toLowerCase();
      if (!mime.startsWith('audio/') && !ALLOWED_AUDIO_MIME_TYPES.has(mime)) {
        callback(
          new BadRequestException(
            'Only WebM, M4A, MP3, OGG, or WAV audio files are allowed',
          ),
          false,
        );
        return;
      }
      callback(null, true);
    },
  };
}

function buildMulterOptions(kind: UploadKind) {
  const destination = ensureUploadDir(kind);

  return {
    storage: diskStorage({
      destination,
      filename: (_req: Request, file: Express.Multer.File, callback) => {
        const rawExt = extname(file.originalname).toLowerCase();
        const ext = ALLOWED_IMAGE_EXTENSIONS[rawExt] ?? '.jpg';
        callback(null, `${uuidv4()}${ext}`);
      },
    }),
    limits: {
      fileSize: Number(process.env[ENV.MAX_FILE_SIZE]) || 5 * 1024 * 1024,
    },
    fileFilter: (
      _req: Request,
      file: Express.Multer.File,
      callback: (error: Error | null, acceptFile: boolean) => void,
    ) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
        callback(
          new BadRequestException(
            'Only JPEG, PNG, WebP, or HEIC images are allowed',
          ),
          false,
        );
        return;
      }
      callback(null, true);
    },
  };
}

function buildFileUrl(
  req: Request,
  kind: UploadKind,
  filename: string,
): string {
  const baseUrl =
    process.env[ENV.BACKEND_URL] || `${req.protocol}://${req.get('host')}`;
  if (kind === 'documents' || kind === 'voice') {
    return `${baseUrl}/api/v1/uploads/${kind}/${filename}`;
  }
  return `${baseUrl}/uploads/${kind}/${filename}`;
}

@ApiTags('uploads')
@ApiBearerAuth()
@Controller('api/v1/uploads')
export class UploadsController {
  private readonly logger = new Logger(UploadsController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Post('avatar')
  @ApiOperation({ summary: 'Upload a profile image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Image uploaded successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or missing file' })
  @UseInterceptors(FileInterceptor('file', buildMulterOptions('avatars')))
  async uploadAvatar(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const stored = await this.storeOptimized(file, 'avatar');

    this.logger.log(
      `Avatar uploaded user=${this.userId(req)} file=${stored.filename} size=${
        stored.size
      }B`,
    );

    return {
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: buildFileUrl(req, 'avatars', stored.filename),
      },
    };
  }

  @Post('document')
  @ApiOperation({ summary: 'Upload a worker verification document' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Document uploaded successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or missing file' })
  @UseInterceptors(FileInterceptor('file', buildMulterOptions('documents')))
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const stored = await this.storeOptimized(file, 'document');

    this.logger.log(
      `Document uploaded user=${this.userId(req)} file=${
        stored.filename
      } size=${stored.size}B`,
    );

    return {
      success: true,
      message: 'Document uploaded successfully',
      data: {
        url: buildFileUrl(req, 'documents', stored.filename),
      },
    };
  }

  @Get('documents/:filename')
  @ApiOperation({ summary: 'Download a protected verification document' })
  async getDocument(
    @Param('filename') rawFilename: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const user = (req as Request & { user?: { id?: string; role?: UserRole } })
      .user;
    if (
      !user ||
      (user.role !== UserRole.ADMIN && user.role !== UserRole.WORKER)
    ) {
      throw new ForbiddenException(
        'Not authorized to access verification documents',
      );
    }

    const safeName = basename(rawFilename);
    if (!safeName || safeName !== rawFilename) {
      throw new BadRequestException('Invalid filename');
    }

    // Ownership: a worker may only fetch their own verification documents.
    // Admins may fetch any. (Previously any WORKER token could download any
    // other worker's documents by filename.)
    if (user.role === UserRole.WORKER) {
      const doc = await this.prisma.workerDocument.findFirst({
        where: { documentUrl: { contains: safeName } },
        include: { worker: { select: { userId: true } } },
      });
      if (!doc || doc.worker.userId !== user.id) {
        throw new ForbiddenException('Not authorized to access this document');
      }
    }

    const docsDir = resolve(process.cwd(), 'uploads', 'documents');
    const filePath = resolve(docsDir, safeName);
    if (!filePath.startsWith(`${docsDir}/`) || !existsSync(filePath)) {
      throw new NotFoundException('Document not found');
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(filePath);
  }

  @Post('voice')
  @ApiOperation({ summary: 'Upload a voice message audio clip' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Voice message uploaded' })
  @UseInterceptors(FileInterceptor('file', buildVoiceMulterOptions()))
  async uploadVoice(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No audio file uploaded');
    }
    this.logger.log(
      `Voice uploaded user=${this.userId(req)} file=${file.filename} size=${file.size}B`,
    );
    return {
      success: true,
      message: 'Voice message uploaded successfully',
      data: {
        url: buildFileUrl(req, 'voice', file.filename),
      },
    };
  }

  @Get('voice/:filename')
  @ApiOperation({ summary: 'Stream an uploaded voice message' })
  async getVoice(
    @Param('filename') rawFilename: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const safeName = basename(rawFilename);
    if (!safeName || safeName !== rawFilename) {
      throw new BadRequestException('Invalid filename');
    }
    // Voice notes are private: only conversation participants (or admins)
    // may stream them. Clients load these via <audio>/player source URLs,
    // which authenticate with ?access_token= (see JwtStrategy).
    const user = (req as Request & { user?: { id?: string; role?: UserRole } })
      .user;
    if (!user?.id) {
      throw new ForbiddenException(
        'Not authorized to access this voice message',
      );
    }
    if (user.role !== UserRole.ADMIN) {
      const message = await this.prisma.message.findFirst({
        where: {
          body: { contains: safeName },
          conversation: {
            OR: [{ customerId: user.id }, { workerUserId: user.id }],
          },
        },
        select: { id: true },
      });
      if (!message) {
        throw new ForbiddenException(
          'Not authorized to access this voice message',
        );
      }
    }
    const voiceDir = resolve(process.cwd(), 'uploads', 'voice');
    const filePath = resolve(voiceDir, safeName);
    if (!filePath.startsWith(`${voiceDir}/`) || !existsSync(filePath)) {
      throw new NotFoundException('Voice message not found');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(filePath);
  }

  /**
   * Multer saves the raw upload; compress it in place before it is served.
   * Phones send multi-megabyte photos, so this normally cuts the file by
   * 80-90%. If the image cannot be decoded, the original file is kept so the
   * upload still succeeds.
   */
  private async storeOptimized(
    file: Express.Multer.File,
    kind: ImageKind,
  ): Promise<{ filename: string; size: number }> {
    try {
      const optimized = await optimizeUploadedFile(file.path, kind);
      return { filename: basename(optimized.path), size: optimized.size };
    } catch (error) {
      this.logger.warn(
        `Could not compress ${kind} upload ${file.filename}: ${
          (error as Error).message
        }`,
      );
      return { filename: file.filename, size: file.size };
    }
  }

  private userId(req: Request): string {
    return (
      (req as Request & { user?: { id?: string } }).user?.id ?? 'anonymous'
    );
  }
}
