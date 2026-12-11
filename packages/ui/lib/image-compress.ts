/**
 * Client-side image compression using HTMLCanvasElement so multi-megabyte
 * phone photos are shrunk to ~40-90 KB WebP/JPEG data URLs before upload.
 */
export type CompressKind = 'avatar' | 'document' | 'site';

export interface CompressOptions {
  maxDimension?: number;
  quality?: number;
  mimeType?: 'image/webp' | 'image/jpeg';
}

const PRESETS: Record<CompressKind, Required<CompressOptions>> = {
  avatar: { maxDimension: 512, quality: 0.68, mimeType: 'image/webp' },
  document: { maxDimension: 1280, quality: 0.72, mimeType: 'image/jpeg' },
  site: { maxDimension: 1024, quality: 0.62, mimeType: 'image/webp' },
};

function resolveOptions(
  kindOrOptions: CompressKind | CompressOptions = 'site',
): Required<CompressOptions> {
  if (typeof kindOrOptions === 'string') {
    return PRESETS[kindOrOptions];
  }
  return {
    maxDimension: kindOrOptions.maxDimension ?? 1024,
    quality: kindOrOptions.quality ?? 0.65,
    mimeType: kindOrOptions.mimeType ?? 'image/webp',
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read image file'));
    img.src = src;
  });
}

function encodeCanvas(
  img: HTMLImageElement,
  options: Required<CompressOptions>,
): string {
  const ratio = Math.min(
    1,
    options.maxDimension /
      Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
  );
  const width = Math.max(1, Math.round((img.naturalWidth || 1) * ratio));
  const height = Math.max(1, Math.round((img.naturalHeight || 1) * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.drawImage(img, 0, 0, width, height);

  const encoded = canvas.toDataURL(options.mimeType, options.quality);
  if (
    options.mimeType === 'image/webp' &&
    !encoded.startsWith('data:image/webp')
  ) {
    return canvas.toDataURL('image/jpeg', options.quality);
  }
  return encoded;
}

export async function compressImageFile(
  file: File,
  kindOrOptions: CompressKind | CompressOptions = 'site',
): Promise<string> {
  const options = resolveOptions(kindOrOptions);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    return encodeCanvas(img, options);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressDataUrl(
  dataUrl: string,
  kindOrOptions: CompressKind | CompressOptions = 'site',
): Promise<string> {
  const options = resolveOptions(kindOrOptions);
  const img = await loadImage(dataUrl);
  return encodeCanvas(img, options);
}
