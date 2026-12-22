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

    // Initial cold-start read seeds Blob cleanly with 0 demo products
    const initial = await readDb();
    expect(initial.products).toEqual([]);
    expect(initial.orders).toEqual([]);
    expect(initial.brands).toHaveLength(4);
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

  it('purges legacy test data once while preserving custom products and uploaded product images', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rak-purge-test-'));
    try {
      process.env.RAK_DATA_DIR = tmpDir;
      const legacyDb = {
        products: [
          {
            id: 'e4-4mkfx',
            brand: 'essence',
            cat: 'Parfums',
            name: 'Teriaq',
            sub: 'Eau de parfum',
            shape: 'bottle',
            c: '#7A3E5C',
            image: 'https://teststore.public.blob.vercel-storage.com/products/teriaq.png',
            rating: 5,
            reviews: 0,
            stock: 10,
            desc: 'Parfum réel',
          },
          {
            id: 'e1',
            brand: 'essence',
            cat: 'Parfums',
            name: 'Ambre Sacré',
            sub: 'Eau de parfum',
            shape: 'bottle',
            c: '#B0703F',
            image: 'https://teststore.public.blob.vercel-storage.com/products/e1-real.jpg',
            rating: 4.8,
            reviews: 214,
            stock: 42,
            desc: 'Photo réelle importée',
          },
          {
            id: 'h1',
            brand: 'hair',
            cat: 'Perruques',
            name: 'Lace Front Body Wave',
            sub: 'Perruque',
            shape: 'wig',
            c: '#2B1D16',
            image: '/images/products/h1.png',
            rating: 4.9,
            reviews: 156,
            stock: 16,
            desc: 'Produit démo non modifié',
          },
        ],
        orders: [{ no: 'RG-2026-10514', total: 161100 }],
        customers: [{ id: 'cust-1', fullName: 'Mireille Kouassi', email: 'mireille.k@email.com' }],
        reviews: [{ id: 'rev-1', authorName: 'Fatou D.' }],
        promotions: [{ id: 'promo-1', code: 'BIENVENUE' }],
        staffUsers: [
          { id: 'st-1', name: 'Rokia Traoré', email: 'rokia.admin@rakgroup.com', role: 'super_admin', twoFactorEnabled: true, active: true, lastLoginAt: '' },
          { id: 'st-admin-rakne', name: "Administrateur Rak'ne", email: 'admin@rakne.com', role: 'super_admin', twoFactorEnabled: true, active: true, lastLoginAt: '' },
        ],
        authUsers: [
          { id: 'usr-mireille', fullName: 'Mireille Kouassi', email: 'mireille.kouassi@example.com', phone: '', city: 'Abidjan', role: 'customer', passwordHash: 'x:y', createdAt: '' },
          { id: 'usr-admin-rakne', fullName: "Administrateur Rak'ne", email: 'admin@rakne.com', phone: '', city: 'Abidjan', role: 'admin', passwordHash: 'x:y', createdAt: '' },
        ],
        storeSettings: { codEnabled: true },
      };
      fs.writeFileSync(path.join(tmpDir, 'db.json'), JSON.stringify(legacyDb), 'utf8');

      const cleaned = await readDb();
      expect(cleaned.storeSettings.testDataPurged).toBe(true);
      expect(cleaned.products.map((p) => p.id)).toEqual(['e4-4mkfx', 'e1']);
      expect(cleaned.products.find((p) => p.id === 'e1')?.reviews).toBe(0);
      expect(cleaned.orders).toEqual([]);
      expect(cleaned.customers).toEqual([]);
      expect(cleaned.reviews).toEqual([]);
      expect(cleaned.promotions).toEqual([]);
      expect(cleaned.staffUsers.map((s) => s.email)).toEqual(['admin@rakne.com']);
      expect(cleaned.authUsers.map((u) => u.email)).toEqual(['admin@rakne.com']);

      // Verify persisted file has testDataPurged: true so future real orders are NOT wiped
      const savedOnDisk = JSON.parse(fs.readFileSync(path.join(tmpDir, 'db.json'), 'utf8'));
      expect(savedOnDisk.storeSettings.testDataPurged).toBe(true);
      expect(savedOnDisk.products).toHaveLength(2);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
