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
import { extname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import type { Request } from 'express';
import { JwtAuthGuard } from '../common/guards';

export const UPLOADS_ROOT = join(process.cwd(), 'uploads');

type UploadKind = 'avatars' | 'documents';

function ensureUploadDir(kind: UploadKind): string {
  const dir = join(UPLOADS_ROOT, kind);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function buildMulterOptions(kind: UploadKind) {
  const destination = ensureUploadDir(kind);

  return {
    storage: diskStorage({
      destination,
      filename: (_req: Request, file: Express.Multer.File, callback) => {
        const ext = extname(file.originalname).toLowerCase() || '.jpg';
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
      if (!file.mimetype.startsWith('image/')) {
        callback(new BadRequestException('Only image files are allowed'), false);
        return;
      }
      callback(null, true);
    },
  };
}

function buildFileUrl(req: Request, kind: UploadKind, filename: string): string {
  const baseUrl =
    process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`;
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
  uploadAvatar(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    this.logger.log(
      `Avatar uploaded user=${this.userId(req)} file=${file.filename} size=${file.size}B`,
    );

    return {
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: buildFileUrl(req, 'avatars', file.filename),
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
  uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    this.logger.log(
      `Document uploaded user=${this.userId(req)} file=${file.filename} size=${file.size}B`,
    );

    return {
      success: true,
      message: 'Document uploaded successfully',
      data: {
        url: buildFileUrl(req, 'documents', file.filename),
      },
    };
  }

  private userId(req: Request): string {
    return (req as Request & { user?: { id?: string } }).user?.id ?? 'anonymous';
  }
}
