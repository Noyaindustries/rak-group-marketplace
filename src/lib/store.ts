import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { del, get, list, put } from '@vercel/blob';
import { revalidatePath } from 'next/cache';
import { DEFAULT_STORE_SETTINGS, INITIAL_DB } from '@/data/seed';
import { deriveBrandPalette } from './brands';
import { DEFAULT_PAYMENT_METHODS, sanitizePaymentMethods } from './payments';
import { sanitizePublicPageContent } from './public-page';
import { isBlobConfigured } from './storage';
import type { AdminRole, AuditLog, Brand, StoreDb, StoreSettings } from './types';

export type StoreBackend = 'vercel-blob' | 'local-fs' | 'ephemeral-tmp';

function resolveDataDir(): string {
  if (process.env.RAK_DATA_DIR) {
    return path.resolve(process.env.RAK_DATA_DIR);
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'rak-group-data');
  }
  return path.join(process.cwd(), 'data');
}

function resolveDbPath(): { dataDir: string; dbPath: string } {
  const dataDir = resolveDataDir();
  return { dataDir, dbPath: path.join(dataDir, 'db.json') };
}

export function getStoreBackend(): StoreBackend {
  if (
    !process.env.RAK_DATA_DIR &&
    isBlobConfigured() &&
    (process.env.VERCEL === '1' || process.env.RAK_STORE_BACKEND === 'blob')
  ) {
    return 'vercel-blob';
  }
  if (process.env.VERCEL === '1' && !process.env.RAK_DATA_DIR) {
    return 'ephemeral-tmp';
  }
  return 'local-fs';
}

function getBlobDbPrefix(): string {
  const secret =
    process.env.RAK_BLOB_DB_KEY?.trim() ||
    process.env.BLOB_READ_WRITE_TOKEN?.trim() ||
    process.env.BLOB_STORE_ID?.trim() ||
    'rak-group-fallback-blob-key';
  const digest = crypto
    .createHmac('sha256', secret)
    .update('rak-group-store-db-v1')
    .digest('hex');
  return `_rak_internal_state/${digest}/db-`;
}

let blobMemCache: { url: string; rawJson: string } | null = null;
let mutationChain: Promise<unknown> = Promise.resolve();

export function resetBlobMemoryCache(): void {
  blobMemCache = null;
}

function cloneSeed(): StoreDb {
  return JSON.parse(JSON.stringify(INITIAL_DB)) as StoreDb;
}

function mergeMissingBrand<T extends { brand?: string }>(
  existing: T[],
  seeded: T[],
  brand: string
): T[] {
  if (existing.some((item) => item.brand === brand)) return existing;
  return [...existing, ...seeded.filter((item) => item.brand === brand)];
}

const LEGACY_DEMO_PRODUCT_IDS = new Set([
  'e1',
  'e2',
  'e3',
  'e4',
  'e5',
  'e6',
  'e7',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  's1',
  's2',
  's3',
  's4',
  's5',
  's6',
  'p1',
  'p2',
  'p3',
  'p4',
]);

const LEGACY_DEMO_AUTH_EMAILS = new Set([
  'mireille.kouassi@example.com',
  'admin@rakgroup.com',
]);

const LEGACY_DEMO_STAFF_IDS = new Set([
  'st-1',
  'st-2',
  'st-3',
  'st-4',
  'st-5',
  'st-6',
  'st-7',
  'st-8',
]);

function hydrateDb(rawDb: Partial<StoreDb>): StoreDb {
  const seed = cloneSeed();
  const rawSettings: Partial<StoreSettings> = rawDb.storeSettings ?? {};
  const needsTestDataPurge = rawSettings.testDataPurged !== true;

  const rawProducts = Array.isArray(rawDb.products) ? rawDb.products : seed.products;
  const baseProducts = needsTestDataPurge
    ? rawProducts
        .filter((p) => {
          if (!LEGACY_DEMO_PRODUCT_IDS.has(p.id)) return true;
          return Boolean(p.image && !p.image.startsWith('/images/products/'));
        })
        .map((p) => (LEGACY_DEMO_PRODUCT_IDS.has(p.id) ? { ...p, reviews: 0 } : p))
    : rawProducts;

  const baseCategories =
    Array.isArray(rawDb.categories) && rawDb.categories.length ? rawDb.categories : seed.categories;
  const baseBlogPosts = needsTestDataPurge
    ? []
    : Array.isArray(rawDb.blogPosts)
      ? rawDb.blogPosts
      : seed.blogPosts;
  const baseBanners = Array.isArray(rawDb.brandBanners) ? rawDb.brandBanners : seed.brandBanners;
  const baseReviews = needsTestDataPurge
    ? []
    : Array.isArray(rawDb.reviews)
      ? rawDb.reviews
      : seed.reviews;

  const hydratedBrands: Brand[] =
    Array.isArray(rawDb.brands) && rawDb.brands.length
      ? rawDb.brands.map((b, idx) => {
          const fallbackPalette = deriveBrandPalette(b.color || '#7A3E5C');
          return {
            ...b,
            shortName: b.shortName?.trim() || b.name,
            color: b.color || fallbackPalette.color,
            dark: b.dark || fallbackPalette.dark,
            soft: b.soft || fallbackPalette.soft,
            bg:
              Array.isArray(b.bg) && b.bg.length === 2
                ? b.bg
                : fallbackPalette.bg,
            cats: Array.isArray(b.cats) && b.cats.length ? b.cats : ['Nouveautés'],
            commits: Array.isArray(b.commits) ? b.commits : [],
            active: b.active !== false,
            order: typeof b.order === 'number' ? b.order : idx + 1,
          };
        })
      : seed.brands;

  const sanitizedPaymentMethods = Array.isArray(rawSettings.paymentMethods)
    ? sanitizePaymentMethods(rawSettings.paymentMethods)
    : DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
  if (
    !rawSettings.codSeeded &&
    !sanitizedPaymentMethods.some((m) => m.id === 'cash-delivery' || m.category === 'cash')
  ) {
    const defaultCod = DEFAULT_PAYMENT_METHODS.find((m) => m.id === 'cash-delivery');
    if (defaultCod) {
      sanitizedPaymentMethods.push({ ...defaultCod });
    }
  }
  const mergedSettings: StoreSettings = {
    ...DEFAULT_STORE_SETTINGS,
    ...rawSettings,
    brandName:
      typeof rawSettings.brandName === 'string'
        ? rawSettings.brandName
        : DEFAULT_STORE_SETTINGS.brandName,
    brandSubtitle:
      typeof rawSettings.brandSubtitle === 'string'
        ? rawSettings.brandSubtitle
        : DEFAULT_STORE_SETTINGS.brandSubtitle,
    brandLogo:
      typeof rawSettings.brandLogo === 'string'
        ? rawSettings.brandLogo
        : DEFAULT_STORE_SETTINGS.brandLogo,
    showBrandName:
      typeof rawSettings.showBrandName === 'boolean'
        ? rawSettings.showBrandName
        : DEFAULT_STORE_SETTINGS.showBrandName,
    showBrandLogo:
      typeof rawSettings.showBrandLogo === 'boolean'
        ? rawSettings.showBrandLogo
        : DEFAULT_STORE_SETTINGS.showBrandLogo,
    storeName:
      typeof rawSettings.storeName === 'string' &&
      rawSettings.storeName !== 'Rak Group Marketplace'
        ? rawSettings.storeName
        : DEFAULT_STORE_SETTINGS.storeName,
    announcementBar:
      typeof rawSettings.announcementBar === 'string' &&
      rawSettings.announcementBar !==
        'Livraison offerte dès 40 000 FCFA · −10 % sur votre look complet (3 univers)'
        ? rawSettings.announcementBar
        : DEFAULT_STORE_SETTINGS.announcementBar,
    codEnabled:
      typeof rawSettings.codEnabled === 'boolean' ? rawSettings.codEnabled : true,
    codFee:
      typeof rawSettings.codFee === 'number' && Number.isFinite(rawSettings.codFee)
        ? Math.max(0, Math.round(rawSettings.codFee))
        : 0,
    codMaxAmount:
      typeof rawSettings.codMaxAmount === 'number' && Number.isFinite(rawSettings.codMaxAmount)
        ? Math.max(0, Math.round(rawSettings.codMaxAmount))
        : 0,
    codSeeded: true,
    testDataPurged: true,
    publicPage: rawSettings.publicPage
      ? sanitizePublicPageContent(rawSettings.publicPage)
      : undefined,
    paymentMethods: sanitizedPaymentMethods,
  };

  const rawAuthUsers =
    Array.isArray(rawDb.authUsers) && rawDb.authUsers.length
      ? rawDb.authUsers
      : seed.authUsers;
  const filteredAuthUsers = needsTestDataPurge
    ? rawAuthUsers.filter((u) => !LEGACY_DEMO_AUTH_EMAILS.has(u.email.toLowerCase()))
    : rawAuthUsers;
  const mergedAuthUsers = filteredAuthUsers.some(
    (u) => u.email.toLowerCase() === 'admin@rakne.com'
  )
    ? filteredAuthUsers
    : [
        ...filteredAuthUsers,
        ...seed.authUsers.filter((u) => u.email.toLowerCase() === 'admin@rakne.com'),
      ];

  const rawStaff = Array.isArray(rawDb.staffUsers) ? rawDb.staffUsers : seed.staffUsers;
  const filteredStaff = needsTestDataPurge
    ? rawStaff.filter((s) => !LEGACY_DEMO_STAFF_IDS.has(s.id))
    : rawStaff;
  const mergedStaff = filteredStaff.some((s) => s.email.toLowerCase() === 'admin@rakne.com')
    ? filteredStaff
    : [
        ...filteredStaff,
        ...seed.staffUsers.filter((s) => s.email.toLowerCase() === 'admin@rakne.com'),
      ];

  return {
    brands: hydratedBrands,
    products: baseProducts,
    categories: mergeMissingBrand(baseCategories, seed.categories, 'epices'),
    authUsers: mergedAuthUsers,
    orders: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.orders)
        ? rawDb.orders
        : seed.orders,
    savTickets: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.savTickets)
        ? rawDb.savTickets
        : seed.savTickets,
    adviceRequests: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.adviceRequests)
        ? rawDb.adviceRequests
        : seed.adviceRequests,
    beautyProfile: needsTestDataPurge ? seed.beautyProfile : (rawDb.beautyProfile ?? seed.beautyProfile),
    addresses: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.addresses)
        ? rawDb.addresses
        : seed.addresses,
    loyaltyPoints: needsTestDataPurge
      ? 0
      : typeof rawDb.loyaltyPoints === 'number'
        ? rawDb.loyaltyPoints
        : seed.loyaltyPoints,
    promotions: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.promotions)
        ? rawDb.promotions
        : seed.promotions,
    flashSales: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.flashSales)
        ? rawDb.flashSales
        : seed.flashSales,
    storeSettings: mergedSettings,
    stockMovements: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.stockMovements)
        ? rawDb.stockMovements
        : seed.stockMovements,
    stockAlerts: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.stockAlerts)
        ? rawDb.stockAlerts
        : seed.stockAlerts,
    customers: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.customers)
        ? rawDb.customers
        : seed.customers,
    looks: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.looks)
        ? rawDb.looks
        : seed.looks,
    blogPosts: baseBlogPosts,
    brandBanners: mergeMissingBrand(baseBanners, seed.brandBanners, 'epices'),
    reviews: baseReviews,
    staffUsers: mergedStaff,
    auditLogs: needsTestDataPurge
      ? []
      : Array.isArray(rawDb.auditLogs)
        ? rawDb.auditLogs
        : seed.auditLogs,
  };
}

function invalidateNextCache(): void {
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Not inside a Next.js request context (e.g. unit tests / build)
  }
}

function readFsDb(): StoreDb {
  const { dbPath } = resolveDbPath();
  try {
    if (!fs.existsSync(dbPath)) {
      const initial = cloneSeed();
      try {
        writeFsDb(initial);
      } catch {
        // read-only environment fallback
      }
      return initial;
    }
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreDb>;
    const hydrated = hydrateDb(parsed);
    if (parsed.storeSettings?.testDataPurged !== true) {
      try {
        writeFsDb(hydrated);
      } catch {
        // read-only environment fallback
      }
    }
    return hydrated;
  } catch {
    return cloneSeed();
  }
}

function writeFsDb(db: StoreDb): void {
  const { dataDir, dbPath } = resolveDbPath();
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const tmpPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, dbPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM') {
      const fallbackDir = path.join(os.tmpdir(), 'rak-group-data');
      fs.mkdirSync(fallbackDir, { recursive: true });
      fs.writeFileSync(path.join(fallbackDir, 'db.json'), JSON.stringify(db, null, 2), 'utf8');
      return;
    }
    throw err;
  }
}

interface ListedBlobEntry {
  url: string;
  pathname: string;
  uploadedAt?: Date;
}

async function listBlobSnapshots(): Promise<ListedBlobEntry[]> {
  const prefix = getBlobDbPrefix();
  const all: ListedBlobEntry[] = [];
  let cursor: string | undefined;

  do {
    const page = await list({ prefix, limit: 100, cursor });
    all.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  return all.sort((a, b) => {
    const cmp = b.pathname.localeCompare(a.pathname);
    if (cmp !== 0) return cmp;
    const at = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
    const bt = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
    return bt - at;
  });
}

async function writeBlobDb(
  db: StoreDb,
  existingSnapshots?: ListedBlobEntry[]
): Promise<void> {
  const prefix = getBlobDbPrefix();
  const rev = `${String(Date.now()).padStart(15, '0')}-${crypto.randomBytes(4).toString('hex')}`;
  const pathname = `${prefix}${rev}.json`;
  const rawJson = JSON.stringify(db);

  const uploaded = await put(pathname, rawJson, {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });

  blobMemCache = { url: uploaded.url, rawJson };

  try {
    const snapshots = existingSnapshots ?? (await listBlobSnapshots());
    // Keep the newly written blob plus the immediately previous snapshot so in-flight readers never hit 404
    const staleUrls = snapshots
      .filter((b) => b.url !== uploaded.url)
      .slice(1)
      .map((b) => b.url);
    if (staleUrls.length > 0) {
      await del(staleUrls);
    }
  } catch {
    // Non-fatal cleanup error
  }
}

async function readBlobDbWithSnapshots(): Promise<{
  db: StoreDb;
  snapshots: ListedBlobEntry[];
}> {
  const snapshots = await listBlobSnapshots();
  if (snapshots.length === 0) {
    const initial = cloneSeed();
    await writeBlobDb(initial, []);
    return { db: initial, snapshots: [] };
  }

  const latest = snapshots[0];
  if (blobMemCache && blobMemCache.url === latest.url) {
    const parsed = JSON.parse(blobMemCache.rawJson) as Partial<StoreDb>;
    const hydrated = hydrateDb(parsed);
    if (parsed.storeSettings?.testDataPurged !== true) {
      try {
        await writeBlobDb(hydrated, snapshots);
      } catch {
        // non-fatal migration persist error
      }
    }
    return { db: hydrated, snapshots };
  }

  let rawJson: string | null = null;
  const result = await get(latest.url, { access: 'public' });
  if (result && result.statusCode === 200 && result.stream) {
    rawJson = await new Response(result.stream).text();
  }

  if (!rawJson) {
    const response = await fetch(latest.url, { cache: 'no-store' });
    if (response.ok) {
      rawJson = await response.text();
    }
  }

  if (!rawJson) {
    const initial = cloneSeed();
    return { db: initial, snapshots };
  }

  blobMemCache = { url: latest.url, rawJson };
  const parsed = JSON.parse(rawJson) as Partial<StoreDb>;
  const hydrated = hydrateDb(parsed);
  if (parsed.storeSettings?.testDataPurged !== true) {
    try {
      await writeBlobDb(hydrated, snapshots);
    } catch {
      // non-fatal migration persist error
    }
  }
  return { db: hydrated, snapshots };
}

export async function readDb(): Promise<StoreDb> {
  if (getStoreBackend() === 'vercel-blob') {
    try {
      const { db } = await readBlobDbWithSnapshots();
      return db;
    } catch {
      if (blobMemCache) {
        try {
          return hydrateDb(JSON.parse(blobMemCache.rawJson) as Partial<StoreDb>);
        } catch {
          // fall through to seed
        }
      }
      return cloneSeed();
    }
  }
  return readFsDb();
}

export async function writeDb(db: StoreDb): Promise<void> {
  if (getStoreBackend() === 'vercel-blob') {
    await writeBlobDb(db);
  } else {
    writeFsDb(db);
  }
  invalidateNextCache();
}

export function mutateDb<T>(fn: (db: StoreDb) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    if (getStoreBackend() === 'vercel-blob') {
      const { db, snapshots } = await readBlobDbWithSnapshots();
      const result = await fn(db);
      await writeBlobDb(db, snapshots);
      invalidateNextCache();
      return result;
    }

    const db = readFsDb();
    const result = await fn(db);
    writeFsDb(db);
    invalidateNextCache();
    return result;
  };

  const next = mutationChain.then(run, run);
  mutationChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function appendAuditLog(
  db: StoreDb,
  entry: Omit<AuditLog, 'id' | 'createdAt'>
): AuditLog {
  const log: AuditLog = {
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(log);
  if (db.auditLogs.length > 300) {
    db.auditLogs = db.auditLogs.slice(0, 300);
  }
  return log;
}

export function extractActor(request: Request): { actorName: string; actorRole: AdminRole } {
  const actorName = decodeURIComponent(request.headers.get('x-admin-actor') || 'Super Admin');
  const rawRole = (request.headers.get('x-admin-role') || 'super_admin') as AdminRole;
  const validRoles: AdminRole[] = [
    'super_admin',
    'manager_essence',
    'manager_hair',
    'manager_sandale',
    'manager_epices',
    'logistics',
    'sav',
    'marketing',
  ];
  const actorRole = validRoles.includes(rawRole) ? rawRole : 'super_admin';
  return { actorName, actorRole };
}
