import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildNewProduct } from './admin-helpers';

interface FakeBlobRecord {
  url: string;
  pathname: string;
  body: string;
  uploadedAt: Date;
}

const fakeBlobStore = new Map<string, FakeBlobRecord>();

vi.mock('@vercel/blob', () => ({
  put: vi.fn(async (pathname: string, body: string) => {
    const url = `https://teststore.public.blob.vercel-storage.com/${pathname}`;
    const rec: FakeBlobRecord = {
      url,
      pathname,
      body: typeof body === 'string' ? body : String(body),
      uploadedAt: new Date(),
    };
    fakeBlobStore.set(url, rec);
    return {
      url,
      downloadUrl: `${url}?download=1`,
      pathname,
      contentType: 'application/json',
      contentDisposition: 'inline',
      etag: `"etag-${fakeBlobStore.size}"`,
    };
  }),
  list: vi.fn(async (options?: { prefix?: string; limit?: number }) => {
    const prefix = options?.prefix ?? '';
    const blobs = Array.from(fakeBlobStore.values())
      .filter((b) => b.pathname.startsWith(prefix))
      .sort((a, b) => a.pathname.localeCompare(b.pathname))
      .map((b) => ({
        url: b.url,
        downloadUrl: `${b.url}?download=1`,
        pathname: b.pathname,
        size: b.body.length,
        uploadedAt: b.uploadedAt,
        etag: '"etag"',
      }));
    return { blobs, hasMore: false };
  }),
  get: vi.fn(async (urlOrPathname: string) => {
    const rec =
      fakeBlobStore.get(urlOrPathname) ??
      Array.from(fakeBlobStore.values()).find((b) => b.pathname === urlOrPathname);
    if (!rec) return null;
    const encoder = new TextEncoder();
    const bytes = encoder.encode(rec.body);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    return {
      statusCode: 200 as const,
      stream,
      headers: new Headers({ 'content-type': 'application/json' }),
      blob: {
        url: rec.url,
        downloadUrl: `${rec.url}?download=1`,
        pathname: rec.pathname,
        contentType: 'application/json',
        contentDisposition: 'inline',
        cacheControl: 'public, max-age=60',
        size: bytes.byteLength,
        uploadedAt: rec.uploadedAt,
        etag: '"etag"',
      },
    };
  }),
  del: vi.fn(async (urls: string | string[]) => {
    const arr = Array.isArray(urls) ? urls : [urls];
    for (const u of arr) {
      fakeBlobStore.delete(u);
    }
  }),
}));

import { getStoreBackend, mutateDb, readDb, resetBlobMemoryCache } from './store';

describe('Rak Group Store Persistence (Local FS & Vercel Blob)', () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    fakeBlobStore.clear();
    resetBlobMemoryCache();
    for (const key of [
      'RAK_DATA_DIR',
      'RAK_STORE_BACKEND',
      'BLOB_READ_WRITE_TOKEN',
      'VERCEL',
    ]) {
      savedEnv[key] = process.env[key];
    }
  });

  afterEach(() => {
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    fakeBlobStore.clear();
    resetBlobMemoryCache();
  });

  it('persists new products and orders on local filesystem via RAK_DATA_DIR', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rak-store-fs-test-'));
    process.env.RAK_DATA_DIR = tmpDir;
    delete process.env.RAK_STORE_BACKEND;

    try {
      expect(getStoreBackend()).toBe('local-fs');

      const created = await mutateDb((db) => {
        const product = buildNewProduct(
          {
            brand: 'essence',
            cat: 'Parfums',
            name: 'Élixir Local Test',
            price: 42000,
            stock: 15,
          },
          db.products.length
        );
        db.products.unshift(product);
        return product;
      });

      const reloaded = await readDb();
      expect(reloaded.products.some((p) => p.id === created.id && p.name === 'Élixir Local Test')).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('persists products and orders across simulated serverless instances via Vercel Blob and prunes old snapshots', async () => {
    delete process.env.RAK_DATA_DIR;
    process.env.RAK_STORE_BACKEND = 'blob';
    process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_secret999';

    expect(getStoreBackend()).toBe('vercel-blob');

    // Initial cold-start read seeds Blob
    const initial = await readDb();
    expect(initial.products.length).toBeGreaterThanOrEqual(23);
    expect(fakeBlobStore.size).toBe(1);

    // Instance A adds a product
    const addedProduct = await mutateDb((db) => {
      const product = buildNewProduct(
        {
          brand: 'essence',
          cat: 'Parfums',
          name: 'Parfum Persistant Prod',
          price: 45000,
          stock: 12,
        },
        db.products.length
      );
      db.products.unshift(product);
      return product;
    });

    // Simulate a completely separate serverless lambda instance (empty in-memory cache)
    resetBlobMemoryCache();
    const fromInstanceB = await readDb();
    expect(
      fromInstanceB.products.some(
        (p) => p.id === addedProduct.id && p.name === 'Parfum Persistant Prod'
      )
    ).toBe(true);

    // Instance B submits an order
    await new Promise((r) => setTimeout(r, 5));
    const orderNo = 'RG-2026-99901';
    await mutateDb((db) => {
      db.orders.unshift({
        no: orderNo,
        date: '21 décembre 2026',
        createdAt: new Date().toISOString(),
        customerName: 'Awa Diallo',
        email: 'awa@example.com',
        phone: '+225 0700000000',
        address: 'Cocody',
        city: 'Abidjan',
        country: "Côte d'Ivoire",
        items: [
          {
            id: addedProduct.id,
            brand: addedProduct.brand,
            name: addedProduct.name,
            label: '50 ml',
            price: 45000,
            qty: 1,
            fulfillmentStatus: 'pending',
          },
        ],
        subTotal: 45000,
        lookDiscount: 0,
        promoDiscount: 0,
        shippingCost: 0,
        total: 45000,
        status: 1,
        ship: 'Livraison à domicile',
        pay: 'Mobile Money (Wave)',
        breakdown: [{ brand: 'essence', gross: 45000, discountShare: 0, net: 45000 }],
      });
    });

    // Instance C (/confirmation/[orderNo]) reads fresh snapshot with empty memory cache
    resetBlobMemoryCache();
    const fromInstanceC = await readDb();
    expect(fromInstanceC.orders.some((o) => o.no === orderNo)).toBe(true);

    // Extra mutation verifies automatic snapshot pruning keeps at most 2 snapshots
    await new Promise((r) => setTimeout(r, 5));
    await mutateDb((db) => {
      db.loyaltyPoints += 50;
    });
    expect(fakeBlobStore.size).toBeLessThanOrEqual(2);
  });
});
