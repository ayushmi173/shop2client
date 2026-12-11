import {
  BadRequestException,
  Controller,
  Logger,
  Post,
  Req,
  UploadedFile,
  UseGuards,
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
import { basename, extname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import type { Request } from 'express';
import { JwtAuthGuard } from '../common/guards';
import { optimizeUploadedFile, type ImageKind } from '../common/images/image-optimizer';

export const UPLOADS_ROOT = join(process.cwd(), 'uploads');

type UploadKind = 'avatars' | 'documents';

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
      fileSize: Number(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024,
    },
    fileFilter: (
      _req: Request,
      file: Express.Multer.File,
      callback: (error: Error | null, acceptFile: boolean) => void,
    ) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
        callback(
          new BadRequestException('Only JPEG, PNG, WebP, or HEIC images are allowed'),
          false,
        );
        return;
      }
      callback(null, true);
    },
  };
}

function buildFileUrl(req: Request, kind: UploadKind, filename: string): string {
  const baseUrl = process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/uploads/${kind}/${filename}`;
}

@ApiTags('uploads')
@ApiBearerAuth()
@Controller('api/v1/uploads')
@UseGuards(JwtAuthGuard)
export class UploadsController {
  private readonly logger = new Logger(UploadsController.name);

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
  async uploadAvatar(@UploadedFile() file: Express.Multer.File, @Req() req: Request) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const stored = await this.storeOptimized(file, 'avatar');

    this.logger.log(
      `Avatar uploaded user=${this.userId(req)} file=${stored.filename} size=${stored.size}B`,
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
  async uploadDocument(@UploadedFile() file: Express.Multer.File, @Req() req: Request) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const stored = await this.storeOptimized(file, 'document');

    this.logger.log(
      `Document uploaded user=${this.userId(req)} file=${stored.filename} size=${stored.size}B`,
    );

    return {
      success: true,
      message: 'Document uploaded successfully',
      data: {
        url: buildFileUrl(req, 'documents', stored.filename),
      },
    };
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
        `Could not compress ${kind} upload ${file.filename}: ${(error as Error).message}`,
      );
      return { filename: file.filename, size: file.size };
    }
  }

  private userId(req: Request): string {
    return (req as Request & { user?: { id?: string } }).user?.id ?? 'anonymous';
  }
}
