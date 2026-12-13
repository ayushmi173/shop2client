import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { readFile, unlink, writeFile } from 'fs/promises';
import { createLogger } from '../logger/app-logger';

const logger = createLogger('ImageOptimizer');

/**
 * Images in this app arrive in two ways: the web app sends base64 data URLs,
 * and the mobile app sends multipart files. Camera photos and live photos are
 * several megabytes each, so every image is re-encoded here before it is stored:
 *
 *  - auto-rotated using the EXIF orientation, metadata stripped
 *  - scaled down to a sane maximum for the way it is displayed
 *  - re-encoded (WebP for avatars, JPEG for documents that must stay legible)
 *
 * Hosted URLs (http/https) are passed through untouched.
 */
export type ImageKind = 'avatar' | 'document' | 'site';

interface ImageProfile {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  format: 'webp' | 'jpeg';
  maxBase64Chars: number;
}

const PROFILES: Record<ImageKind, ImageProfile> = {
  // Shown at 64-160px in cards and the profile header.
  avatar: {
    maxWidth: 512,
    maxHeight: 512,
    quality: 70,
    format: 'webp',
    maxBase64Chars: 30_000_000, // ~22 MB of binary input
  },
  // Aadhaar/PAN images are read by a human admin, so keep the text sharp.
  // 1440px on the long edge at quality 75 is ~85-95% smaller than the
  // phone photo, while the number and address stay readable.
  document: {
    maxWidth: 1440,
    maxHeight: 1440,
    quality: 75,
    format: 'jpeg',
    maxBase64Chars: 40_000_000,
  },
  // Site / problem & completion photos: aggressive WebP compression for minimal cloud storage.
  site: {
    maxWidth: 1080,
    maxHeight: 1080,
    quality: 68,
    format: 'webp',
    maxBase64Chars: 20_000_000,
  },
};

// Guards against decompression bombs: 40 megapixels is far above any phone.
const MAX_INPUT_PIXELS = 40_000_000;

const DATA_URL_PATTERN = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]*)$/i;

interface ImageFormatInfo {
  mimeType: string;
  extension: string;
}

const FORMAT_INFO: Record<string, ImageFormatInfo> = {
  jpeg: { mimeType: 'image/jpeg', extension: '.jpg' },
  png: { mimeType: 'image/png', extension: '.png' },
  webp: { mimeType: 'image/webp', extension: '.webp' },
  avif: { mimeType: 'image/avif', extension: '.avif' },
  gif: { mimeType: 'image/gif', extension: '.gif' },
  tiff: { mimeType: 'image/tiff', extension: '.tiff' },
};

const FALLBACK_FORMAT: ImageFormatInfo = {
  mimeType: 'image/jpeg',
  extension: '.jpg',
};

export interface OptimizedImage {
  buffer: Buffer;
  mimeType: string;
  extension: string;
}

function isRemoteUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/**
 * Re-encode one image buffer. If the re-encoded copy is somehow larger than the
 * input, the original bytes are returned with their real format.
 */
export async function optimizeImageBuffer(
  buffer: Buffer,
  kind: ImageKind,
): Promise<OptimizedImage> {
  const profile = PROFILES[kind];
  logger.debug(
    `Re-encoding a ${kind} image (${buffer.length} bytes, target ${profile.format} ${profile.maxWidth}x${profile.maxHeight})`,
  );

  const resize = () => {
    const pipeline = sharp(buffer, {
      failOn: 'error',
      limitInputPixels: MAX_INPUT_PIXELS,
    })
      .rotate()
      .resize({
        width: profile.maxWidth,
        height: profile.maxHeight,
        fit: 'inside',
        withoutEnlargement: true,
      });

    return profile.format === 'webp'
      ? pipeline.webp({ quality: profile.quality, effort: 6 }).toBuffer()
      : pipeline.jpeg({ quality: profile.quality, mozjpeg: true }).toBuffer();
  };

  const optimized = await resize();

  if (optimized.length < buffer.length) {
    logger.debug(
      `Compressed the ${kind} image from ${buffer.length} to ${optimized.length} bytes`,
    );
    return profile.format === 'webp'
      ? { buffer: optimized, mimeType: 'image/webp', extension: '.webp' }
      : { buffer: optimized, mimeType: 'image/jpeg', extension: '.jpg' };
  }

  logger.debug(
    `The compressed ${kind} image was larger, so the original ${buffer.length} bytes are kept`,
  );
  const metadata = await sharp(buffer)
    .metadata()
    .catch(() => null);
  const format = FORMAT_INFO[metadata?.format ?? ''] ?? FALLBACK_FORMAT;

  return { buffer, ...format };
}

/**
 * Optimize an image file saved on disk (multipart uploads). The file is
 * replaced with the compressed copy, using the extension of the real output
 * format. Returns the new path and size.
 */
export async function optimizeUploadedFile(
  filePath: string,
  kind: ImageKind,
): Promise<{ path: string; size: number }> {
  const raw = await readFile(filePath);
  const optimized = await optimizeImageBuffer(raw, kind);

  const targetPath = filePath.replace(/\.[^./\\]+$/, '') + optimized.extension;
  await writeFile(targetPath, optimized.buffer);
  if (targetPath !== filePath) {
    await unlink(filePath).catch(() => undefined);
  }

  logger.debug(
    `Saved the ${kind} file as ${targetPath} (${raw.length} -> ${optimized.buffer.length} bytes)`,
  );

  return { path: targetPath, size: optimized.buffer.length };
}

/**
 * Optimize a base64 data URL for storage. Non-data-URL values (hosted image
 * URLs, or empty strings) are returned unchanged.
 */
export async function optimizeDataUrlImage(
  value: string | null | undefined,
  kind: ImageKind,
): Promise<string | undefined> {
  const input = value?.trim();
  if (!input) return undefined;

  // Already a normal URL — nothing to re-encode.
  if (isRemoteUrl(input)) return input;

  const match = DATA_URL_PATTERN.exec(input);
  if (!match) {
    throw new BadRequestException(
      'Image must be a base64 data URL or an https URL',
    );
  }

  const profile = PROFILES[kind];

  if (input.length > profile.maxBase64Chars) {
    throw new BadRequestException(
      `Image is too large (max ${Math.round(
        profile.maxBase64Chars / 1_000_000,
      )} MB encoded)`,
    );
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) {
    throw new BadRequestException('Image data is empty');
  }

  try {
    const optimized = await optimizeImageBuffer(buffer, kind);

    logger.debug(
      `Re-encoded the ${kind} image from ${match[1]} to ${optimized.mimeType}: ${buffer.length} -> ${optimized.buffer.length} bytes`,
    );

    return `data:${optimized.mimeType};base64,${optimized.buffer.toString(
      'base64',
    )}`;
  } catch (error) {
    logger.warn(`Could not process ${kind} image: ${(error as Error).message}`);
    throw new BadRequestException('The uploaded image could not be processed');
  }
}

/**
 * Optimize several images at once (e.g. Aadhaar front/back + selfie).
 */
export async function optimizeDataUrlImages(
  values: Array<{ value?: string; kind: ImageKind }>,
): Promise<Array<string | undefined>> {
  return Promise.all(
    values.map(({ value, kind }) => optimizeDataUrlImage(value, kind)),
  );
}
