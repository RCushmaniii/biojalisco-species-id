import { put, del } from '@vercel/blob';
import { PIPELINE } from './pipeline-config';

export async function uploadImage(
  base64Data: string,
  filename: string
): Promise<{ url: string; pathname: string }> {
  // Convert base64 to Buffer
  const buffer = Buffer.from(base64Data, 'base64');

  // Compress with sharp
  const sharp = (await import('sharp')).default;
  const compressed = await sharp(buffer)
    .jpeg({ quality: PIPELINE.storage.jpegQuality })
    .resize({
      width: PIPELINE.storage.maxDimensionPx,
      height: PIPELINE.storage.maxDimensionPx,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .toBuffer();

  const blob = await put(`observations/${filename}.jpg`, compressed, {
    access: PIPELINE.storage.access,
    contentType: 'image/jpeg',
  });

  return { url: blob.url, pathname: blob.pathname };
}

export function getImageUrl(blobUrl: string): string {
  // Route private blob URLs through our authenticated image proxy
  if (blobUrl.includes('.private.blob.vercel-storage.com/')) {
    return `/api/image?url=${encodeURIComponent(blobUrl)}`;
  }
  return blobUrl;
}

export async function deleteImage(url: string): Promise<void> {
  await del(url);
}
