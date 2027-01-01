import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

const ALLOWED_MIME_EXTENSIONS = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
  ['image/avif', '.avif'],
]);

export function isAllowedImageMime(mimeType: string): boolean {
  return ALLOWED_MIME_EXTENSIONS.has(mimeType.toLowerCase());
}

export function getExtensionForMime(mimeType: string): string {
  return ALLOWED_MIME_EXTENSIONS.get(mimeType.toLowerCase()) || '.bin';
}

export function validateImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  const mime = mimeType.toLowerCase();

  // JPEG: FF D8 FF
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mime === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  // GIF: 47 49 46 38
  if (mime === 'image/gif') {
    return (
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38
    );
  }
  // WEBP: RIFF....WEBP
  if (mime === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  // AVIF: ftyp at offset 4
  if (mime === 'image/avif') {
    return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
}

export function resolveSafePhotoPath(storageKey: string): string {
  const cleanKey = path.basename(storageKey);
  if (cleanKey !== storageKey || storageKey.includes('..') || storageKey.includes('/') || storageKey.includes('\\')) {
    throw new Error('Invalid storage key');
  }
  const resolved = path.resolve(env.photosDir, cleanKey);
  const root = path.resolve(env.photosDir);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error('Attempted path traversal blocked');
  }
  return resolved;
}

export async function savePrivatePhoto(
  buffer: Buffer,
  mimeType: string
): Promise<{ storageKey: string; filePath: string }> {
  if (!isAllowedImageMime(mimeType)) {
    throw new Error('Unsupported image format. Please upload JPEG, PNG, WebP, GIF, or AVIF images.');
  }
  if (!validateImageMagicBytes(buffer, mimeType)) {
    throw new Error('Uploaded file content does not match a valid image.');
  }
  fs.mkdirSync(env.photosDir, { recursive: true });
  const ext = getExtensionForMime(mimeType);
  const storageKey = `${crypto.randomUUID()}${ext}`;
  const filePath = resolveSafePhotoPath(storageKey);
  await fs.promises.writeFile(filePath, buffer, { mode: 0o600 });
  return { storageKey, filePath };
}

export async function deletePrivatePhoto(storageKey: string): Promise<void> {
  try {
    const filePath = resolveSafePhotoPath(storageKey);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  } catch {
    // Ignore missing file on cleanup so database consistency isn't blocked
  }
}

export function photoExists(storageKey: string): boolean {
  try {
    const filePath = resolveSafePhotoPath(storageKey);
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}
