import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAX_UPLOAD_BYTES,
  deleteUploadedAsset,
  listUploadedAssets,
  resolveLocalUploadPath,
  sanitizeFileName,
  uploadImageAsset,
  validateImageFile,
} from './storage';

describe('Rak Group Image Storage (Local & Blob helpers)', () => {
  it('validates supported image MIME types and size boundaries', () => {
    expect(validateImageFile('image/png', 1024)).toEqual({ ok: true });
    expect(validateImageFile('image/webp', 2048)).toEqual({ ok: true });
    expect(validateImageFile('application/pdf', 1024).ok).toBe(false);
    expect(validateImageFile('image/png', 0).ok).toBe(false);
    expect(validateImageFile('image/png', MAX_UPLOAD_BYTES + 1).ok).toBe(false);
  });

  it('sanitizes filenames and blocks directory traversal paths', () => {
    const clean = sanitizeFileName('Élixir d’Été 2026!.JPG', 'image/jpeg');
    expect(clean).toMatch(/^elixir-d-ete-2026-[a-z0-9]+-[a-z0-9]+\.jpg$/);

    expect(resolveLocalUploadPath(['..', 'secret.txt'])).toBeNull();
    expect(resolveLocalUploadPath(['products', 'ok.png'])).not.toBeNull();
  });

  it('uploads, lists, and deletes local product image assets in an isolated dir', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rak-upload-test-'));
    const prevEnv = process.env.RAK_UPLOADS_DIR;
    process.env.RAK_UPLOADS_DIR = tmpDir;

    try {
      const tinyPng = Buffer.from(
        '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
        'hex'
      );
      const asset = await uploadImageAsset({
        buffer: tinyPng,
        filename: 'test parfum.png',
        contentType: 'image/png',
        folder: 'products',
        target: 'local',
      });

      expect(asset.provider).toBe('local');
      expect(asset.url.startsWith('/api/uploads/products/')).toBe(true);

      const listed = await listUploadedAssets('products');
      expect(listed.some((a) => a.url === asset.url)).toBe(true);

      const deleted = await deleteUploadedAsset(asset.url);
      expect(deleted).toBe(true);

      const logoAsset = await uploadImageAsset({
        buffer: tinyPng,
        filename: 'mon logo.png',
        contentType: 'image/png',
        folder: 'branding',
        target: 'local',
      });
      expect(logoAsset.folder).toBe('branding');
      expect(logoAsset.url.startsWith('/api/uploads/branding/')).toBe(true);

      const brandingList = await listUploadedAssets('branding');
      expect(brandingList.some((a) => a.url === logoAsset.url)).toBe(true);

      expect(await deleteUploadedAsset(logoAsset.url)).toBe(true);
    } finally {
      if (prevEnv === undefined) delete process.env.RAK_UPLOADS_DIR;
      else process.env.RAK_UPLOADS_DIR = prevEnv;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
