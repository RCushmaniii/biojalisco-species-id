import exifr from "exifr";
import { PIPELINE } from './pipeline-config';

export interface ExifMetadata {
  latitude: number | null;
  longitude: number | null;
  dateTaken: string | null;
  cameraMake: string | null;
  cameraModel: string | null;
}

/**
 * Extract GPS coordinates and camera metadata from a File's EXIF data.
 * Returns null values for any field that isn't present.
 * Works client-side — exifr reads the File object directly.
 */
export async function extractExif(file: File): Promise<ExifMetadata> {
  const empty: ExifMetadata = {
    latitude: null,
    longitude: null,
    dateTaken: null,
    cameraMake: null,
    cameraModel: null,
  };

  try {
    const data = await exifr.parse(file, {
      gps: true,
      pick: [
        "DateTimeOriginal",
        "Make",
        "Model",
        "GPSLatitude",
        "GPSLongitude",
      ],
    });

    if (!data) return empty;

    return {
      latitude: typeof data.latitude === "number" ? data.latitude : null,
      longitude: typeof data.longitude === "number" ? data.longitude : null,
      dateTaken: data.DateTimeOriginal
        ? data.DateTimeOriginal instanceof Date
          ? data.DateTimeOriginal.toISOString()
          : String(data.DateTimeOriginal)
        : null,
      cameraMake: data.Make ? String(data.Make).trim() : null,
      cameraModel: data.Model ? String(data.Model).trim() : null,
    };
  } catch {
    // EXIF extraction failed (e.g. PNG without EXIF, corrupted data)
    return empty;
  }
}

/**
 * Longest side, in pixels, of any image sent to /api/identify.
 *
 * Matches the server: lib/blob.ts stores at most 1920px, and GPT-4o's
 * high-detail mode works from a downscaled copy anyway. Sending more pixels
 * than this buys nothing and costs the upload.
 */
export const MAX_UPLOAD_DIMENSION = PIPELINE.upload.maxDimensionPx;

/**
 * Largest data URL, in characters, that may be posted to /api/identify.
 *
 * Vercel rejects any request body over 4.5 MB with a 413 before the function
 * runs (verified 2026-12-18: a 6 MB POST returned 413). The body is this
 * string plus a few hundred bytes of JSON, so 4,000,000 characters leaves
 * real headroom. Before this limit existed, images were re-encoded at full
 * native resolution and a modern phone photo could exceed 4.5 MB, which
 * surfaced to the user as an unexplained failure.
 */
export const MAX_UPLOAD_CHARS = PIPELINE.upload.maxChars;

// Tried in order until the result fits. 0.85 fits for essentially every
// 1920px photo; the lower steps exist for pathological, noise-heavy images.
const JPEG_QUALITY_STEPS = PIPELINE.upload.jpegQualitySteps;

/**
 * Draw any image source to a canvas no larger than MAX_UPLOAD_DIMENSION on
 * its longest side and return it as a JPEG data URL under MAX_UPLOAD_CHARS.
 *
 * Re-rendering through a canvas also drops all EXIF metadata, including GPS,
 * so nothing embedded in the original file leaves the device.
 */
export function encodeForUpload(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
): string {
  if (!sourceWidth || !sourceHeight) {
    throw new Error("Image has no dimensions");
  }

  const scale = Math.min(
    1,
    MAX_UPLOAD_DIMENSION / Math.max(sourceWidth, sourceHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable");
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

  for (const quality of JPEG_QUALITY_STEPS) {
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrl.length <= MAX_UPLOAD_CHARS) return dataUrl;
  }
  throw new Error("Image is too large to upload even after compression");
}

/**
 * Re-render an image through a canvas to strip all EXIF metadata (privacy)
 * and downscale it for upload. Returns a clean JPEG data URL with no embedded
 * GPS or camera info.
 */
export function stripExif(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        resolve(encodeForUpload(img, img.naturalWidth, img.naturalHeight));
      } catch (error) {
        reject(
          error instanceof Error ? error : new Error("Image encoding failed"),
        );
      }
    };
    img.onerror = () =>
      reject(new Error("Failed to load image for EXIF stripping"));
    img.src = dataUrl;
  });
}
