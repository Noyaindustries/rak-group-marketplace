import { BRAND_ORDER } from '@/data/seed';
import { getBrandOrFallback } from './brands';
import { priceFrom } from './pricing';
import type {
  AdminModuleId,
  AdminRole,
  Brand,
  BrandId,
  Order,
  OrderStatus,
  Product,
  StoreDb,
} from './types';

export interface RoleDefinition {
  id: AdminRole;
  label: string;
  shortLabel: string;
  description: string;
  brandScope: BrandId | 'all';
  modules: AdminModuleId[];
  color: string;
}

export const ALL_ADMIN_MODULES: Array<{ id: AdminModuleId; label: string }> = [
  { id: 'overview', label: 'Pilotage & Reporting' },
  { id: 'orders', label: 'Commandes & Logistique' },
  { id: 'brands', label: 'Marques & Univers' },
  { id: 'catalog', label: 'Catalogue (PIM)' },
  { id: 'inventory', label: 'Stocks & Séries limitées' },
  { id: 'promotions', label: 'Promotions & Look' },
  { id: 'customers', label: 'Clientes (CRM) & Fidélité' },
  { id: 'sav', label: 'SAV, Retours & Conseils' },
  { id: 'content', label: 'Page publique & Contenus' },
  { id: 'team', label: 'Équipe, Rôles & Audit' },
  { id: 'settings', label: 'Paramètres' },
];

export const ROLE_CONFIG: Record<AdminRole, RoleDefinition> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super-Admin Groupe',
    shortLabel: 'Super-Admin',
    description: 'Accès total à toutes les marques, paramètres financiers, équipe et sécurité.',
    brandScope: 'all',
    modules: ['overview', 'orders', 'brands', 'catalog', 'inventory', 'promotions', 'customers', 'sav', 'content', 'team', 'settings'],
    color: '#1B1613',
  },
  manager_essence: {
    id: 'manager_essence',
    label: "Manager Rak'Essence",
    shortLabel: "Manager Essence",
    description: "Gestion restreinte à l'univers Rak'Essence (catalogue, stocks, commandes, promos).",
    brandScope: 'essence',
    modules: ['overview', 'orders', 'catalog', 'inventory', 'promotions', 'sav', 'content'],
    color: '#7A3E5C',
  },
  manager_hair: {
    id: 'manager_hair',
    label: "Manager Rak'hair",
    shortLabel: 'Manager Hair',
    description: "Gestion restreinte à l'univers Rak'hair + conseils capillaires personnalisés.",
    brandScope: 'hair',
    modules: ['overview', 'orders', 'catalog', 'inventory', 'promotions', 'sav', 'content'],
    color: '#8A5A2B',
  },
  manager_sandale: {
    id: 'manager_sandale',
    label: 'Manager Mô Sandales',
    shortLabel: 'Manager Sandales',
    description: "Gestion restreinte à l'univers Mô Sandales (pointures, séries limitées, retours taille).",
    brandScope: 'sandale',
    modules: ['overview', 'orders', 'catalog', 'inventory', 'promotions', 'sav', 'content'],
    color: '#2F6B5E',
  },
  manager_epices: {
    id: 'manager_epices',
    label: 'Manager Vos Épices BIO',
    shortLabel: 'Manager Épices',
    description: "Gestion restreinte à l'univers Vos Épices 100% BIO (catalogue bio, lots, coffrets).",
    brandScope: 'epices',
    modules: ['overview', 'orders', 'catalog', 'inventory', 'promotions', 'sav', 'content'],
    color: '#4D6B2A',
  },
  logistics: {
    id: 'logistics',
    label: 'Logistique & Entrepôt',
    shortLabel: 'Logistique',
    description: 'Préparation des commandes multi-marques, expéditions, réassorts et stocks.',
    brandScope: 'all',
    modules: ['overview', 'orders', 'inventory'],
    color: '#4A5568',
  },
  sav: {
    id: 'sav',
    label: 'Service Client & SAV',
    shortLabel: 'SAV',
    description: 'Traitement des retours, échanges gratuits, remboursements, avoirs et conseils.',
    brandScope: 'all',
    modules: ['overview', 'orders', 'sav', 'customers'],
    color: '#9C4221',
  },
  marketing: {
    id: 'marketing',
    label: 'Marketing & Merchandising',
    shortLabel: 'Marketing',
    description: 'Marques, promotions, ventes flash, looks prêts à porter, blog, bannières et avis.',
    brandScope: 'all',
    modules: ['overview', 'brands', 'promotions', 'customers', 'content'],
    color: '#B08D57',
  },
};

export function canAccessModule(role: AdminRole, moduleId: AdminModuleId): boolean {
  return ROLE_CONFIG[role]?.modules.includes(moduleId) ?? false;
}

export function getRoleBrandScope(role: AdminRole): BrandId | 'all' {
  return ROLE_CONFIG[role]?.brandScope ?? 'all';
}

export interface MonthlyRevenuePoint {
  monthKey: string;
  label: string;
  essence: number;
  hair: number;
  sandale: number;
  epices: number;
  byBrand: Record<string, number>;
  total: number;
  orders: number;
  aov: number;
  multiBrandCount: number;
}

export interface OrderStatusStat {
  status: OrderStatus;
  label: string;
  count: number;
  revenue: number;
  pct: number;
  color: string;
}

export interface CustomerSegmentStat {
  segment: string;
  count: number;
  revenue: number;
  pct: number;
  color: string;
}

export interface TopProductStat {
  id: string;
  name: string;
  brand: BrandId;
  units: number;
  revenue: number;
}

export interface PaymentStat {
  method: string;
  count: number;
  revenue: number;
  pct: number;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  multiBrandOrders: number;
  multiBrandRate: number;
  brandNet: Record<BrandId, number>;
  brandGross: Record<BrandId, number>;
  brandDiscount: Record<BrandId, number>;
  totalBrandNet: number;
  openSavCount: number;
  pendingAdviceCount: number;
  sandaleSizeReturnRate: number;
  stockValue: number;
  stockValueByBrand: Record<BrandId, number>;
  lowStockCount: number;
  outOfStockCount: number;
  pendingAlertsCount: number;
  ordersToPrepareCount: number;
  revenueGrowthPct: number;
  aovGrowthPct: number;
  savResolutionRate: number;
  twoFactorRate: number;
  monthlySeries: MonthlyRevenuePoint[];
  orderStatusMix: OrderStatusStat[];
  segmentMix: CustomerSegmentStat[];
  paymentMix: PaymentStat[];
  topProducts: TopProductStat[];
}

export function orderMatchesBrand(order: Order, brand: BrandId | 'all'): boolean {
  if (brand === 'all') return true;
  return order.items.some((i) => i.brand === brand) || order.breakdown.some((b) => b.brand === brand);
}

export function computeAnalytics(db: StoreDb, brandScope: BrandId | 'all' = 'all'): AnalyticsSummary {
  const activeOrders = db.orders.filter((o) => o.status !== 5);
  const scopedOrders = activeOrders.filter((o) => orderMatchesBrand(o, brandScope));

  const brandIds = Array.from(
    new Set([...BRAND_ORDER, ...(db.brands ?? []).map((b) => b.id)])
  );
  const brandNet: Record<BrandId, number> = {};
  const brandGross: Record<BrandId, number> = {};
  const brandDiscount: Record<BrandId, number> = {};
  for (const id of brandIds) {
    brandNet[id] = 0;
    brandGross[id] = 0;
    brandDiscount[id] = 0;
  }

  let totalRevenue = 0;
  let multiBrandOrders = 0;

  for (const o of scopedOrders) {
    if (o.breakdown.length >= 2) multiBrandOrders += 1;
    if (brandScope === 'all') {
      totalRevenue += o.total;
    } else {
      const line = o.breakdown.find((b) => b.brand === brandScope);
      totalRevenue += line ? line.net : 0;
    }
    for (const b of o.breakdown) {
      brandGross[b.brand] = (brandGross[b.brand] ?? 0) + b.gross;
      brandDiscount[b.brand] = (brandDiscount[b.brand] ?? 0) + b.discountShare;
      brandNet[b.brand] = (brandNet[b.brand] ?? 0) + b.net;
    }
  }

  const totalOrders = scopedOrders.length;
  const averageOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;
  const multiBrandRate = totalOrders > 0 ? Math.round((multiBrandOrders / totalOrders) * 100) : 0;
  const totalBrandNet = Object.values(brandNet).reduce((s, v) => s + v, 0);

  // Sandale size return rate KPI (< 8% target in PRD)
  const sandaleOrdersCount = activeOrders.filter((o) =>
    o.items.some((i) => i.brand === 'sandale')
  ).length;
  const sandaleSizeTicketsCount = db.savTickets.filter(
    (t) =>
      (t.brand === 'sandale' || t.type.toLowerCase().includes('pointure')) &&
      t.reason.toLowerCase().includes('taille')
  ).length;
  const sandaleSizeReturnRate =
    sandaleOrdersCount > 0 ? Math.round((sandaleSizeTicketsCount / sandaleOrdersCount) * 1000) / 10 : 0;

  // Stock metrics
  const defaultThreshold = db.storeSettings?.defaultLowStockThreshold ?? 15;
  const scopedProducts = db.products.filter((p) => brandScope === 'all' || p.brand === brandScope);
  const stockValueByBrand: Record<BrandId, number> = {};
  for (const id of brandIds) stockValueByBrand[id] = 0;
  let stockValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const p of db.products) {
    const val = priceFrom(p) * p.stock;
    stockValueByBrand[p.brand] = (stockValueByBrand[p.brand] ?? 0) + val;
  }
  for (const p of scopedProducts) {
    stockValue += priceFrom(p) * p.stock;
    const threshold = p.lowStockThreshold ?? defaultThreshold;
    if (p.stock === 0) outOfStockCount += 1;
    else if (p.stock <= threshold) lowStockCount += 1;
  }

  const openSavCount = db.savTickets.filter(
    (t) =>
      t.status !== 'Résolu' &&
      (brandScope === 'all' || !t.brand || t.brand === brandScope)
  ).length;

  const pendingAdviceCount =
    brandScope === 'all' || brandScope === 'hair'
      ? db.adviceRequests.filter((a) => !a.status || a.status === 'Nouvelle' || a.status === 'Contactée').length
      : 0;

  const pendingAlertsCount = db.stockAlerts.filter(
    (a) => !a.notified && (brandScope === 'all' || a.brand === brandScope)
  ).length;

  const ordersToPrepareCount = scopedOrders.filter((o) => o.status === 1 || o.status === 2).length;

  // Monthly revenue series
  const monthMap = new Map<string, MonthlyRevenuePoint>();
  const monthNames = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  for (const o of activeOrders) {
    if (!orderMatchesBrand(o, brandScope)) continue;
    const dt = new Date(o.createdAt);
    const key = Number.isNaN(dt.getTime())
      ? '2026-12'
      : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = Number.isNaN(dt.getTime())
      ? 'déc. 26'
      : `${monthNames[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`;

    if (!monthMap.has(key)) {
      const byBrandInit: Record<string, number> = {};
      for (const id of brandIds) byBrandInit[id] = 0;
      monthMap.set(key, {
        monthKey: key,
        label,
        essence: 0,
        hair: 0,
        sandale: 0,
        epices: 0,
        byBrand: byBrandInit,
        total: 0,
        orders: 0,
        aov: 0,
        multiBrandCount: 0,
      });
    }
    const point = monthMap.get(key)!;
    point.orders += 1;
    if (o.breakdown.length >= 2) {
      point.multiBrandCount += 1;
    }
    for (const b of o.breakdown) {
      if (brandScope === 'all' || brandScope === b.brand) {
        if (b.brand === 'essence') point.essence += b.net;
        else if (b.brand === 'hair') point.hair += b.net;
        else if (b.brand === 'sandale') point.sandale += b.net;
        else if (b.brand === 'epices') point.epices += b.net;
        point.byBrand[b.brand] = (point.byBrand[b.brand] ?? 0) + b.net;
        point.total += b.net;
      }
    }
  }
  const monthlySeries = Array.from(monthMap.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((pt) => ({
      ...pt,
      aov: pt.orders > 0 ? Math.round(pt.total / pt.orders) : 0,
    }));

  const prevMonth = monthlySeries.length >= 2 ? monthlySeries[monthlySeries.length - 2] : null;
  const lastMonth = monthlySeries.length >= 2 ? monthlySeries[monthlySeries.length - 1] : null;
  const revenueGrowthPct =
    prevMonth && lastMonth && prevMonth.total > 0
      ? Math.round(((lastMonth.total - prevMonth.total) / prevMonth.total) * 100)
      : 0;
  const aovGrowthPct =
    prevMonth && lastMonth && prevMonth.aov > 0
      ? Math.round(((lastMonth.aov - prevMonth.aov) / prevMonth.aov) * 100)
      : 0;

  // SAV resolution rate & 2FA coverage
  const scopedSav = db.savTickets.filter(
    (t) => brandScope === 'all' || !t.brand || t.brand === brandScope
  );
  const resolvedSav = scopedSav.filter(
    (t) => t.status === 'Résolu' || t.status === 'Remboursé' || t.status === 'Échangé'
  );
  const savResolutionRate =
    scopedSav.length > 0 ? Math.round((resolvedSav.length / scopedSav.length) * 100) : 100;

  const activeStaff = db.staffUsers.filter((u) => u.active);
  const twoFactorStaff = activeStaff.filter((u) => u.twoFactorEnabled);
  const twoFactorRate =
    activeStaff.length > 0 ? Math.round((twoFactorStaff.length / activeStaff.length) * 100) : 100;

  // Order status pipeline mix (includes status 5 for full pipeline visibility)
  const STATUS_META: Array<{ status: OrderStatus; label: string; color: string }> = [
    { status: 1, label: 'Payée', color: '#B08D57' },
    { status: 2, label: 'En préparation', color: '#8A5A2B' },
    { status: 3, label: 'Expédiée', color: '#7A3E5C' },
    { status: 4, label: 'Livrée', color: '#2F6B5E' },
    { status: 5, label: 'Remboursée', color: '#B84A39' },
  ];
  const allScopedOrders = db.orders.filter((o) => orderMatchesBrand(o, brandScope));
  const totalAllScopedOrders = allScopedOrders.length;
  const orderStatusMix: OrderStatusStat[] = STATUS_META.map((meta) => {
    const matching = allScopedOrders.filter((o) => o.status === meta.status);
    const rev = matching.reduce((sum, o) => {
      if (brandScope === 'all') return sum + o.total;
      return sum + (o.breakdown.find((b) => b.brand === brandScope)?.net ?? 0);
    }, 0);
    return {
      status: meta.status,
      label: meta.label,
      count: matching.length,
      revenue: rev,
      pct: totalAllScopedOrders > 0 ? Math.round((matching.length / totalAllScopedOrders) * 100) : 0,
      color: meta.color,
    };
  });

  // Customer CRM segments mix (revenue summed from matching active orders by customer email)
  const spentByEmail = new Map<string, number>();
  for (const o of scopedOrders) {
    const emailKey = o.email.trim().toLowerCase();
    const orderRev =
      brandScope === 'all'
        ? o.total
        : o.breakdown.find((b) => b.brand === brandScope)?.net ?? 0;
    spentByEmail.set(emailKey, (spentByEmail.get(emailKey) ?? 0) + orderRev);
  }

  const SEGMENT_COLORS = ['#1B1613', '#B08D57', '#7A3E5C', '#2F6B5E', '#8A5A2B', '#6B5E54'];
  const segMap = new Map<string, { count: number; revenue: number }>();
  for (const c of db.customers) {
    const seg = c.segment || 'Standard';
    const prev = segMap.get(seg) ?? { count: 0, revenue: 0 };
    const custRev = spentByEmail.get(c.email.trim().toLowerCase()) ?? 0;
    segMap.set(seg, { count: prev.count + 1, revenue: prev.revenue + custRev });
  }
  const totalCustomersCount = db.customers.length;
  const segmentMix: CustomerSegmentStat[] = Array.from(segMap.entries())
    .sort((a, b) => b[1].count - a[1].count || b[1].revenue - a[1].revenue)
    .map(([segment, data], idx) => ({
      segment,
      count: data.count,
      revenue: data.revenue,
      pct: totalCustomersCount > 0 ? Math.round((data.count / totalCustomersCount) * 100) : 0,
      color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
    }));

  // Payment mix
  const payMap = new Map<string, { count: number; revenue: number }>();
  for (const o of scopedOrders) {
    const rev =
      brandScope === 'all'
        ? o.total
        : o.breakdown.find((b) => b.brand === brandScope)?.net ?? 0;
    const prev = payMap.get(o.pay) ?? { count: 0, revenue: 0 };
    payMap.set(o.pay, { count: prev.count + 1, revenue: prev.revenue + rev });
  }
  const paymentMix: PaymentStat[] = Array.from(payMap.entries())
    .map(([method, data]) => ({
      method,
      count: data.count,
      revenue: data.revenue,
      pct: totalOrders > 0 ? Math.round((data.count / totalOrders) * 100) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Top products
  const prodMap = new Map<string, TopProductStat>();
  for (const o of scopedOrders) {
    for (const item of o.items) {
      if (brandScope !== 'all' && item.brand !== brandScope) continue;
      const cur = prodMap.get(item.id) ?? {
        id: item.id,
        name: item.name,
        brand: item.brand,
        units: 0,
        revenue: 0,
      };
      cur.units += item.qty;
      cur.revenue += item.price * item.qty;
      prodMap.set(item.id, cur);
    }
  }
  const topProducts = Array.from(prodMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  return {
    totalRevenue,
    totalOrders,
    averageOrderValue,
    multiBrandOrders,
    multiBrandRate,
    brandNet,
    brandGross,
    brandDiscount,
    totalBrandNet,
    openSavCount,
    pendingAdviceCount,
    sandaleSizeReturnRate,
    stockValue,
    stockValueByBrand,
    lowStockCount,
    outOfStockCount,
    pendingAlertsCount,
    ordersToPrepareCount,
    revenueGrowthPct,
    aovGrowthPct,
    savResolutionRate,
    twoFactorRate,
    monthlySeries,
    orderStatusMix,
    segmentMix,
    paymentMix,
    topProducts,
  };
}

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[;"\n\r,]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function toCsv(headers: string[], rows: Array<Array<unknown>>, delimiter = ';'): string {
  const lines = [
    headers.map(escapeCsvCell).join(delimiter),
    ...rows.map((row) => row.map(escapeCsvCell).join(delimiter)),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface CsvImportResult {
  valid: Array<Partial<Product>>;
  errors: Array<{ line: number; message: string }>;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCatalogCsv(csvText: string, brandsList?: Brand[]): CsvImportResult {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { valid: [], errors: [{ line: 1, message: 'Fichier CSV vide.' }] };
  }

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      valid: [],
      errors: [{ line: 1, message: 'Le CSV doit contenir une ligne d’en-tête et au moins une ligne produit.' }],
    };
  }

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = splitCsvLine(lines[0], delimiter).map((h) => h.toLowerCase());

  const idxOf = (names: string[]) => headers.findIndex((h) => names.includes(h));
  const brandIdx = idxOf(['marque', 'brand']);
  const catIdx = idxOf(['categorie', 'catégorie', 'cat', 'category']);
  const nameIdx = idxOf(['nom', 'name']);
  const subIdx = idxOf(['sous_titre', 'sub', 'subtitle']);
  const priceIdx = idxOf(['prix', 'price']);
  const stockIdx = idxOf(['stock', 'quantite', 'quantité']);
  const badgeIdx = idxOf(['badge']);
  const descIdx = idxOf(['description', 'desc']);

  if (brandIdx === -1 || nameIdx === -1 || priceIdx === -1) {
    return {
      valid: [],
      errors: [
        {
          line: 1,
          message: 'Colonnes obligatoires manquantes : marque, nom, prix.',
        },
      ],
    };
  }

  const valid: Array<Partial<Product>> = [];
  const errors: Array<{ line: number; message: string }> = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i], delimiter);
    const rawBrand = (cols[brandIdx] ?? '').toLowerCase().trim();
    let brand: BrandId | null = null;
    if (rawBrand === 'essence' || rawBrand.includes("rak'essence") || rawBrand.includes('essence')) {
      brand = 'essence';
    } else if (rawBrand === 'hair' || rawBrand.includes('rak hair') || rawBrand.includes("rak'hair")) {
      brand = 'hair';
    } else if (rawBrand === 'sandale' || rawBrand.includes('sandale') || rawBrand.includes('mô')) {
      brand = 'sandale';
    } else if (rawBrand === 'epices' || rawBrand.includes('épice') || rawBrand.includes('epice') || rawBrand.includes('bio')) {
      brand = 'epices';
    } else if (brandsList?.length) {
      const matched = brandsList.find(
        (b) =>
          b.id.toLowerCase() === rawBrand ||
          b.name.toLowerCase() === rawBrand ||
          b.shortName.toLowerCase() === rawBrand ||
          rawBrand.includes(b.id.toLowerCase())
      );
      if (matched) brand = matched.id;
    }

    const name = cols[nameIdx] ?? '';
    const price = Number((cols[priceIdx] ?? '').replace(/\s+/g, ''));
    const stock = stockIdx >= 0 ? Number(cols[stockIdx] ?? '20') : 20;

    if (!brand) {
      const expected = (brandsList?.map((b) => b.id) ?? BRAND_ORDER).join(', ');
      errors.push({ line: i + 1, message: `Marque inconnue « ${cols[brandIdx] ?? ''} » (attendu : ${expected}).` });
      continue;
    }
    if (!name.trim()) {
      errors.push({ line: i + 1, message: 'Nom du produit manquant.' });
      continue;
    }
    if (!Number.isFinite(price) || price <= 0) {
      errors.push({ line: i + 1, message: `Prix invalide « ${cols[priceIdx] ?? ''} ».` });
      continue;
    }

    const brandInfo = getBrandOrFallback(brand, brandsList);
    const cat = (catIdx >= 0 && cols[catIdx]) || brandInfo.cats[0] || 'Nouveautés';
    valid.push({
      brand,
      cat,
      name: name.trim(),
      sub: (subIdx >= 0 && cols[subIdx]) || cat,
      price: Math.round(price),
      stock: Number.isFinite(stock) && stock >= 0 ? Math.round(stock) : 20,
      badge: badgeIdx >= 0 && cols[badgeIdx] ? cols[badgeIdx] : undefined,
      desc: (descIdx >= 0 && cols[descIdx]) || 'Création importée via CSV Rak Group.',
    });
  }

  return { valid, errors };
}

export function buildNewProduct(
  body: Partial<Product> & { price?: number },
  existingCount: number,
  brandRecord?: Brand
): Product {
  const brand = body.brand!;
  const prefix =
    brand === 'essence'
      ? 'e'
      : brand === 'hair'
        ? 'h'
        : brand === 'epices'
          ? 'p'
          : brand === 'sandale'
            ? 's'
            : brand.replace(/[^a-z0-9]/gi, '').slice(0, 2).toLowerCase() || 'm';
  const stock = Math.max(0, Number(body.stock ?? 20));
  const id = `${prefix}${existingCount + 1}-${Date.now().toString(36).slice(-3)}${Math.random()
    .toString(36)
    .slice(2, 4)}`;
  const slug =
    body.seo?.slug ||
    (body.name || id)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

  const product: Product = {
    id,
    brand,
    cat: body.cat!,
    name: body.name!.trim(),
    sub: body.sub?.trim() || body.cat!,
    shape:
      body.shape ||
      (brand === 'essence'
        ? 'bottle'
        : brand === 'hair'
          ? 'wig'
          : brand === 'epices'
            ? 'jar'
            : brand === 'sandale'
              ? 'sandal'
              : 'box'),
    c:
      body.c ||
      brandRecord?.color ||
      (brand === 'essence'
        ? '#7A3E5C'
        : brand === 'hair'
          ? '#2B1D16'
          : brand === 'epices'
            ? '#4D6B2A'
            : '#2F6B5E'),
    image:
      body.image ||
      (brand === 'epices'
        ? '/images/products/p1.svg'
        : brand === 'essence' || brand === 'hair' || brand === 'sandale'
          ? `/images/products/${prefix}1.png`
          : brandRecord?.cover || brandRecord?.logo || '/images/products/e1.png'),
    bg: body.bg,
    badge: body.badge || undefined,
    old: typeof body.old === 'number' && body.old > 0 ? body.old : undefined,
    rating: typeof body.rating === 'number' ? body.rating : 5.0,
    reviews: typeof body.reviews === 'number' ? body.reviews : 0,
    stock,
    desc: body.desc?.trim() || "Nouvelle création Rak'ne — Belle Allure.",
    sku: body.sku?.trim() || `RG-${brand.toUpperCase().slice(0, 3)}-${String(existingCount + 101)}`,
    lowStockThreshold:
      typeof body.lowStockThreshold === 'number' ? body.lowStockThreshold : 15,
    preorder: Boolean(body.preorder),
    preorderDate: body.preorderDate || undefined,
    active: body.active !== undefined ? body.active : true,
    seo: body.seo ?? {
      title: `${body.name!.trim()} · Rak'ne — Belle Allure`,
      description: (body.desc || body.sub || body.cat || '').slice(0, 155),
      slug,
    },
  };

  if (brand === 'essence') {
    product.family = body.family || 'Orientale';
    product.conc = body.conc || 'Eau de parfum';
    product.tenue = body.tenue || '6 à 8 h';
    product.sillage = body.sillage || 'Modéré';
    product.notes = body.notes ?? {
      top: 'Bergamote, fleur blanche',
      heart: 'Rose, jasmin',
      base: 'Ambre, musc',
    };
    product.variants =
      body.variants && body.variants.length > 0
        ? body.variants
        : [{ l: '50 ml', p: Number(body.price ?? 32000) }];
  } else if (brand === 'hair') {
    product.texture = body.texture || 'Body wave';
    product.hairType = body.hairType || '100 % cheveux humains (Remy)';
    product.lace = body.lace || 'Lace frontale HD 13×4';
    product.color = body.color || 'Noir naturel (1B)';
    product.lengths = body.lengths && body.lengths.length > 0 ? body.lengths : [16, 20, 24];
    product.opt2 = body.opt2 ?? { label: 'Densité', values: ['150 %', '180 %'] };
    product.base = Number(body.base ?? body.price ?? 95000);
    product.li = Number(body.li ?? 15000);
    product.di = Number(body.di ?? 12000);
  } else if (brand === 'epices') {
    product.origin = body.origin || "Afrique de l'Ouest";
    product.bioCert = body.bioCert || '100 % Agriculture Biologique';
    product.intensity = body.intensity || 'Aromatique';
    product.usage = body.usage || 'Cuisine quotidienne & marinades';
    product.variants =
      body.variants && body.variants.length > 0
        ? body.variants
        : [{ l: '100 g · Pot verre', p: Number(body.price ?? 5500) }];
  } else if (brand === 'sandale') {
    product.price = Number(body.price ?? 39000);
    product.sizes = body.sizes && body.sizes.length > 0 ? body.sizes : [36, 37, 38, 39, 40, 41, 42];
    product.out = body.out ?? [];
    product.material = body.material || 'Cuir tressé';
    product.sole = body.sole || 'Cuir et gomme antidérapante';
    product.heel = body.heel || '2 cm';
    product.fit = body.fit || 'Chausse normalement';
    product.colors = body.colors || 'Camel, noir';
    if (body.limited) {
      product.limited = body.limited;
    }
  } else {
    if (body.variants && body.variants.length > 0) {
      product.variants = body.variants;
    } else {
      product.price = Number(body.price ?? 25000);
    }
    if (body.colors) product.colors = body.colors;
    if (body.material) product.material = body.material;
    if (body.limited) product.limited = body.limited;
  }

  return product;
}
