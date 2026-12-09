import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { createLogger } from '../logger/app-logger';

const logger = createLogger('ImageOptimizer');

/**
 * Images in this app are captured in the browser and sent to the API as base64
 * data URLs, which are then stored in Postgres (avatarUrl, worker documents).
 * Raw camera images are several megabytes of base64 each, so every image is
 * re-encoded here before it is persisted:
 *
 *  - auto-rotated using the EXIF orientation, metadata stripped
 *  - scaled down to a sane maximum for the way it is displayed
 *  - re-encoded (WebP for avatars, JPEG for documents that must stay legible)
 *
 * Hosted URLs (http/https) are passed through untouched.
 */
export type ImageKind = 'avatar' | 'document';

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
    quality: 80,
    format: 'webp',
    maxBase64Chars: 30_000_000, // ~22 MB of binary input
  },
  // Aadhaar images are read by a human admin, so keep more resolution/quality.
  document: {
    maxWidth: 1600,
    maxHeight: 1600,
    quality: 82,
    format: 'jpeg',
    maxBase64Chars: 40_000_000,
  },
};

// Guards against decompression bombs: 40 megapixels is far above any phone.
const MAX_INPUT_PIXELS = 40_000_000;

const DATA_URL_PATTERN = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]*)$/i;

function isRemoteUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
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
    throw new BadRequestException('Image must be a base64 data URL or an https URL');
  }

  const profile = PROFILES[kind];

  if (input.length > profile.maxBase64Chars) {
    throw new BadRequestException(
      `Image is too large (max ${Math.round(profile.maxBase64Chars / 1_000_000)} MB encoded)`,
    );
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) {
    throw new BadRequestException('Image data is empty');
  }

  try {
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

    const optimized =
      profile.format === 'webp'
        ? await pipeline.webp({ quality: profile.quality, effort: 4 }).toBuffer()
        : await pipeline.jpeg({ quality: profile.quality, mozjpeg: true }).toBuffer();

    // If re-encoding somehow made it bigger, keep the smaller of the two.
    const output = optimized.length < buffer.length ? optimized : buffer;

    logger.debug(
      `optimized ${kind}: ${buffer.length} -> ${output.length} bytes (${match[1]})`,
    );

    return `data:image/${profile.format};base64,${output.toString('base64')}`;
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
  return Promise.all(values.map(({ value, kind }) => optimizeDataUrlImage(value, kind)));
}
