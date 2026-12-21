import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { del, list, put } from '@vercel/blob';

export type UploadFolder = 'products' | 'categories' | 'branding' | 'brands';
export type UploadTarget = 'auto' | 'blob' | 'local';

export const ALLOWED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
] as const;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 Mo

const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
};

export interface UploadedImageAsset {
  url: string;
  pathname: string;
  filename: string;
  size: number;
  contentType: string;
  folder: UploadFolder;
  provider: 'vercel-blob' | 'local';
  uploadedAt: string;
}

export function isBlobConfigured(): boolean {
  const hasToken = Boolean(
    process.env.BLOB_READ_WRITE_TOKEN && process.env.BLOB_READ_WRITE_TOKEN.trim()
  );
  const hasOidc = Boolean(
    process.env.BLOB_STORE_ID &&
      process.env.BLOB_STORE_ID.trim() &&
      process.env.VERCEL_OIDC_TOKEN &&
      process.env.VERCEL_OIDC_TOKEN.trim()
  );
  return hasToken || hasOidc;
}

export function getLocalUploadsRoot(): string {
  const override = process.env.RAK_UPLOADS_DIR;
  if (override) return path.resolve(override);
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'rak-uploads');
  }
  return path.join(process.cwd(), 'public', 'uploads');
}

export function validateImageFile(
  mimeType: string,
  size: number
): { ok: true } | { ok: false; error: string } {
  const normalizedMime = mimeType.toLowerCase().trim();
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(normalizedMime)) {
    return {
      ok: false,
      error: 'Format non supporté. Utilisez PNG, JPG, WEBP, AVIF ou GIF.',
    };
  }
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: 'Le fichier image est vide.' };
  }
  if (size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'Image trop volumineuse (maximum 5 Mo).' };
  }
  return { ok: true };
}

export function sanitizeFileName(rawName: string, mimeType: string): string {
  const parsed = path.parse(rawName || 'image');
  const slugBase = parsed.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  const safeBase = slugBase || 'image';
  const ext = EXT_BY_MIME[mimeType.toLowerCase()] ?? 'png';
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return `${safeBase}-${stamp}.${ext}`;
}

export function getContentTypeFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

export function resolveLocalUploadPath(relativeSegments: string[]): string | null {
  if (relativeSegments.length === 0) return null;
  const cleanSegments = relativeSegments.map((s) => s.trim()).filter(Boolean);
  if (cleanSegments.some((s) => s.includes('..') || s.includes('/') || s.includes('\\'))) {
    return null;
  }
  const root = path.resolve(getLocalUploadsRoot());
  const target = path.resolve(root, ...cleanSegments);
  if (!target.startsWith(`${root}${path.sep}`)) {
    return null;
  }
  return target;
}

export async function uploadImageAsset({
  buffer,
  filename,
  contentType,
  folder = 'products',
  target = 'auto',
}: {
  buffer: Buffer;
  filename: string;
  contentType: string;
  folder?: UploadFolder;
  target?: UploadTarget;
}): Promise<UploadedImageAsset> {
  const validation = validateImageFile(contentType, buffer.byteLength);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const safeName = sanitizeFileName(filename, contentType);
  const forceBlobOnVercel =
    process.env.VERCEL === '1' && !process.env.RAK_UPLOADS_DIR && isBlobConfigured();
  const useBlob =
    forceBlobOnVercel || target === 'blob' || (target !== 'local' && isBlobConfigured());

  if (useBlob) {
    if (!isBlobConfigured()) {
      throw new Error(
        'BLOB_READ_WRITE_TOKEN non configuré. Connectez Vercel Blob ou choisissez le stockage local.'
      );
    }
    const blob = await put(`${folder}/${safeName}`, buffer, {
      access: 'public',
      contentType,
      addRandomSuffix: true,
    });
    return {
      url: blob.url,
      pathname: blob.pathname,
      filename: path.basename(blob.pathname),
      size: buffer.byteLength,
      contentType,
      folder,
      provider: 'vercel-blob',
      uploadedAt: new Date().toISOString(),
    };
  }

  // Local upload (public/uploads/products|categories or os.tmpdir fallback)
  let root = getLocalUploadsRoot();
  let destDir = path.join(root, folder);
  try {
    fs.mkdirSync(destDir, { recursive: true });
  } catch {
    root = path.join(os.tmpdir(), 'rak-uploads');
    destDir = path.join(root, folder);
    fs.mkdirSync(destDir, { recursive: true });
  }

  const destFile = path.join(destDir, safeName);
  fs.writeFileSync(destFile, buffer);

  return {
    url: `/api/uploads/${folder}/${safeName}`,
    pathname: `${folder}/${safeName}`,
    filename: safeName,
    size: buffer.byteLength,
    contentType,
    folder,
    provider: 'local',
    uploadedAt: new Date().toISOString(),
  };
}

export async function listUploadedAssets(
  folder?: UploadFolder
): Promise<UploadedImageAsset[]> {
  const results: UploadedImageAsset[] = [];
  const folders: UploadFolder[] = folder
    ? [folder]
    : ['products', 'categories', 'branding', 'brands'];

  // 1. Local files
  const root = getLocalUploadsRoot();
  for (const f of folders) {
    const dir = path.join(root, f);
    if (!fs.existsSync(dir)) continue;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isFile() || ent.name.startsWith('.')) continue;
      const fullPath = path.join(dir, ent.name);
      const stat = fs.statSync(fullPath);
      const mime = getContentTypeFromPath(ent.name);
      if (mime === 'application/octet-stream') continue;
      results.push({
        url: `/api/uploads/${f}/${ent.name}`,
        pathname: `${f}/${ent.name}`,
        filename: ent.name,
        size: stat.size,
        contentType: mime,
        folder: f,
        provider: 'local',
        uploadedAt: stat.mtime.toISOString(),
      });
    }
  }

  // 2. Vercel Blob files if configured
  if (isBlobConfigured()) {
    try {
      for (const f of folders) {
        const listed = await list({ prefix: `${f}/`, limit: 60 });
        for (const b of listed.blobs) {
          results.push({
            url: b.url,
            pathname: b.pathname,
            filename: path.basename(b.pathname),
            size: b.size,
            contentType: getContentTypeFromPath(b.pathname),
            folder: f,
            provider: 'vercel-blob',
            uploadedAt: b.uploadedAt.toISOString(),
          });
        }
      }
    } catch {
      // ignore remote list errors in offline environments
    }
  }

  return results.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export async function deleteUploadedAsset(url: string): Promise<boolean> {
  if (!url) return false;
  if (url.startsWith('https://') && url.includes('.blob.vercel-storage.com')) {
    if (!isBlobConfigured()) return false;
    await del(url);
    return true;
  }

  const prefixes = ['/api/uploads/', '/uploads/'];
  for (const prefix of prefixes) {
    if (url.startsWith(prefix)) {
      const rel = url.slice(prefix.length).split('/').filter(Boolean);
      const resolved = resolveLocalUploadPath(rel);
      if (resolved && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
        return true;
      }
    }
  }
  return false;
}
