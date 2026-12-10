/**
 * Client-side image compression for the web app.
 *
 * Documents (Aadhaar, PAN, proof photos) and avatars are picked from the phone
 * gallery at full camera resolution. A 12 MP photo is several megabytes, which
 * is slow to upload and too big to keep in the database, so every image is
 * resized and re-encoded here before it leaves the browser:
 *
 *  - large photos are scaled down to a readable maximum size
 *  - JPEG quality steps down until the file fits a byte budget
 *  - if the original is already smaller than the result, it is kept as-is
 *
 * A phone photo normally gets 80-90% smaller and stays sharp enough to read
 * the Aadhaar number. The API re-encodes the image again, so both paths agree.
 */
export type ImageKind = 'avatar' | 'document';

interface CompressProfile {
  /** Longest edge in pixels. */
  maxEdge: number;
  /** First JPEG quality tried. */
  quality: number;
  /** Stop lowering the quality here. */
  minQuality: number;
  /** Size budget for the encoded image. */
  targetBytes: number;
}

const PROFILES: Record<ImageKind, CompressProfile> = {
  avatar: { maxEdge: 512, quality: 0.82, minQuality: 0.6, targetBytes: 120_000 },
  document: { maxEdge: 1800, quality: 0.85, minQuality: 0.62, targetBytes: 600_000 },
};

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the image'));
    reader.readAsDataURL(blob);
  });
}

interface DecodedImage {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
}

async function decodeImage(file: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      // 'from-image' applies the EXIF rotation, so phone photos are upright.
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      // Some browsers cannot decode every format; try the <img> path.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not read the image'));
      element.src = url;
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/**
 * Compress an image file and return a base64 data URL that the API accepts.
 * Throws when the file cannot be decoded (for example a HEIC photo in a browser
 * that does not support it).
 */
export async function compressImageFile(file: File, kind: ImageKind = 'document'): Promise<string> {
  const profile = PROFILES[kind];
  const { source, width, height } = await decodeImage(file);

  const scale = Math.min(1, profile.maxEdge / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const context = canvas.getContext('2d');
  if (!context) {
    if (source instanceof ImageBitmap) source.close();
    throw new Error('Could not process the image');
  }

  // JPEG has no transparency, so fill white instead of letting PNG turn black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, targetWidth, targetHeight);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, targetWidth, targetHeight);
  if (source instanceof ImageBitmap) source.close();

  let quality = profile.quality;
  let blob = await encode(canvas, quality);
  while (blob && blob.size > profile.targetBytes && quality > profile.minQuality) {
    quality = Math.max(profile.minQuality, quality - 0.08);
    blob = await encode(canvas, quality);
  }

  if (!blob) throw new Error('Could not process the image');

  // Nothing was resized and the original is already smaller: keep it.
  if (scale === 1 && file.size <= blob.size) {
    return readAsDataUrl(file);
  }

  return readAsDataUrl(blob);
}

/**
 * Compress an image file for an avatar and return a base64 data URL.
 */
export function compressAvatarFile(file: File): Promise<string> {
  return compressImageFile(file, 'avatar');
}
