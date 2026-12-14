import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_STORE_SETTINGS, INITIAL_DB } from '@/data/seed';
import { deriveBrandPalette } from './brands';
import { DEFAULT_PAYMENT_METHODS, sanitizePaymentMethods } from './payments';
import type { AdminRole, AuditLog, Brand, StoreDb, StoreSettings } from './types';

function resolveDataDir(): string {
  if (process.env.RAK_DATA_DIR) {
    return path.resolve(process.env.RAK_DATA_DIR);
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'rak-group-data');
  }
  return path.join(process.cwd(), 'data');
}

const DATA_DIR = resolveDataDir();
const DB_PATH = path.join(DATA_DIR, 'db.json');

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

function hydrateDb(rawDb: Partial<StoreDb>): StoreDb {
  const seed = cloneSeed();
  const baseProducts =
    Array.isArray(rawDb.products) && rawDb.products.length ? rawDb.products : seed.products;
  const baseCategories =
    Array.isArray(rawDb.categories) && rawDb.categories.length ? rawDb.categories : seed.categories;
  const baseBlogPosts = Array.isArray(rawDb.blogPosts) ? rawDb.blogPosts : seed.blogPosts;
  const baseBanners = Array.isArray(rawDb.brandBanners) ? rawDb.brandBanners : seed.brandBanners;
  const baseReviews = Array.isArray(rawDb.reviews) ? rawDb.reviews : seed.reviews;
  const baseStaff = Array.isArray(rawDb.staffUsers) ? rawDb.staffUsers : seed.staffUsers;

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

  const rawSettings: Partial<StoreSettings> = rawDb.storeSettings ?? {};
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
    paymentMethods: Array.isArray(rawSettings.paymentMethods)
      ? sanitizePaymentMethods(rawSettings.paymentMethods)
      : DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m })),
  };

  const baseAuthUsers =
    Array.isArray(rawDb.authUsers) && rawDb.authUsers.length
      ? rawDb.authUsers
      : seed.authUsers;
  const mergedAuthUsers = baseAuthUsers.some(
    (u) => u.email.toLowerCase() === 'admin@rakne.com'
  )
    ? baseAuthUsers
    : [
        ...baseAuthUsers,
        ...seed.authUsers.filter((u) => u.email.toLowerCase() === 'admin@rakne.com'),
      ];

  let mergedStaff = baseStaff.some((s) => s.role === 'manager_epices')
    ? baseStaff
    : [...baseStaff, ...seed.staffUsers.filter((s) => s.role === 'manager_epices')];
  if (!mergedStaff.some((s) => s.email.toLowerCase() === 'admin@rakne.com')) {
    mergedStaff = [
      ...mergedStaff,
      ...seed.staffUsers.filter((s) => s.email.toLowerCase() === 'admin@rakne.com'),
    ];
  }

  return {
    brands: hydratedBrands,
    products: mergeMissingBrand(baseProducts, seed.products, 'epices'),
    categories: mergeMissingBrand(baseCategories, seed.categories, 'epices'),
    authUsers: mergedAuthUsers,
    orders: Array.isArray(rawDb.orders) ? rawDb.orders : seed.orders,
    savTickets: Array.isArray(rawDb.savTickets) ? rawDb.savTickets : seed.savTickets,
    adviceRequests: Array.isArray(rawDb.adviceRequests) ? rawDb.adviceRequests : seed.adviceRequests,
    beautyProfile: rawDb.beautyProfile ?? seed.beautyProfile,
    addresses: Array.isArray(rawDb.addresses) ? rawDb.addresses : seed.addresses,
    loyaltyPoints: typeof rawDb.loyaltyPoints === 'number' ? rawDb.loyaltyPoints : seed.loyaltyPoints,
    promotions: Array.isArray(rawDb.promotions) ? rawDb.promotions : seed.promotions,
    flashSales: Array.isArray(rawDb.flashSales) ? rawDb.flashSales : seed.flashSales,
    storeSettings: mergedSettings,
    stockMovements: Array.isArray(rawDb.stockMovements) ? rawDb.stockMovements : seed.stockMovements,
    stockAlerts: Array.isArray(rawDb.stockAlerts) ? rawDb.stockAlerts : seed.stockAlerts,
    customers: Array.isArray(rawDb.customers) ? rawDb.customers : seed.customers,
    looks: Array.isArray(rawDb.looks) ? rawDb.looks : seed.looks,
    blogPosts: mergeMissingBrand(baseBlogPosts, seed.blogPosts, 'epices'),
    brandBanners: mergeMissingBrand(baseBanners, seed.brandBanners, 'epices'),
    reviews: mergeMissingBrand(baseReviews, seed.reviews, 'epices'),
    staffUsers: mergedStaff,
    auditLogs: Array.isArray(rawDb.auditLogs) ? rawDb.auditLogs : seed.auditLogs,
  };
}

export function readDb(): StoreDb {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initial = cloneSeed();
      try {
        writeDb(initial);
      } catch {
        // read-only environment fallback
      }
      return initial;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreDb>;
    return hydrateDb(parsed);
  } catch {
    return cloneSeed();
  }
}

export function writeDb(db: StoreDb): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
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

export function mutateDb<T>(fn: (db: StoreDb) => T): T {
  const db = readDb();
  const result = fn(db);
  writeDb(db);
  return result;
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
