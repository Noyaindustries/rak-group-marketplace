import { BRANDS, INITIAL_BRANDS } from '@/data/seed';
import type { Brand, BrandId } from './types';

const RESERVED_BRAND_SLUGS = new Set([
  'all',
  'admin',
  'api',
  'new',
  'edit',
  'marques',
  'produits',
  'categories',
  'panier',
  'compte',
]);

export const CORE_BRAND_IDS = new Set(['essence', 'hair', 'sandale', 'epices']);

export function isCoreBrand(id: string): boolean {
  return CORE_BRAND_IDS.has(id);
}

export function slugifyBrandId(raw: string): string {
  const slug = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  if (!slug || RESERVED_BRAND_SLUGS.has(slug)) {
    return slug ? `marque-${slug}` : '';
  }
  return slug;
}

function clampChannel(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHexColor(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16),
      parseInt(cleaned[1] + cleaned[1], 16),
      parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  return [122, 62, 92]; // #7A3E5C fallback
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((c) => clampChannel(c).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  ratioB: number
): string {
  const ratioA = 1 - ratioB;
  return rgbToHex(
    a[0] * ratioA + b[0] * ratioB,
    a[1] * ratioA + b[1] * ratioB,
    a[2] * ratioA + b[2] * ratioB
  );
}

/**
 * Generates a cohesive luxury palette (dark, soft, gradient bg) from one brand hex color.
 */
export function deriveBrandPalette(rawHex: string): {
  color: string;
  dark: string;
  soft: string;
  bg: [string, string];
} {
  const rgb = parseHexColor(rawHex);
  const color = rgbToHex(rgb[0], rgb[1], rgb[2]);
  const dark = mixRgb(rgb, [24, 18, 15], 0.52);
  const soft = mixRgb(rgb, [252, 249, 246], 0.88);
  const bg0 = mixRgb(rgb, [253, 250, 247], 0.91);
  const bg1 = mixRgb(rgb, [242, 234, 226], 0.78);
  return { color, dark, soft, bg: [bg0, bg1] };
}

export function sortBrands(brands?: Brand[] | null): Brand[] {
  const list = Array.isArray(brands) && brands.length ? brands : INITIAL_BRANDS;
  return [...list].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name, 'fr')
  );
}

export function getActiveBrands(brands?: Brand[] | null): Brand[] {
  return sortBrands(brands).filter((b) => b.active !== false);
}

export function buildBrandMap(brands?: Brand[] | null): Record<string, Brand> {
  const map: Record<string, Brand> = { ...BRANDS };
  if (Array.isArray(brands)) {
    for (const b of brands) {
      if (b?.id) map[b.id] = b;
    }
  }
  return map;
}

export function getBrandOrFallback(
  brandId: BrandId | undefined | null,
  brands?: Brand[] | Record<string, Brand> | null
): Brand {
  const id = (brandId || 'essence').trim();
  if (Array.isArray(brands)) {
    const found = brands.find((b) => b.id === id);
    if (found) return found;
  } else if (brands && brands[id]) {
    return brands[id];
  }
  if (BRANDS[id]) return BRANDS[id];

  const palette = deriveBrandPalette('#7A5C46');
  const label = id
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  return {
    id,
    name: label || 'Marque',
    shortName: label || 'Marque',
    logo: '',
    cover: '/images/brands/essence.png',
    verb: 'Découvrir',
    zone: 'Collection',
    ...palette,
    tagline: 'Créations signature sélectionnées avec soin.',
    desc: 'Collection officielle de notre maison.',
    cats: ['Nouveautés'],
    commits: [
      { icon: 'sparkle', title: 'Sélection exigeante', subtitle: 'Qualité contrôlée' },
      { icon: 'shield', title: 'Paiement sécurisé', subtitle: 'Panier unique multi-marques' },
      { icon: 'gift', title: 'Service attentif', subtitle: 'Livraison rapide & suivi' },
    ],
    returns: 'Retour sous 14 jours si le produit est neuf et scellé.',
    active: true,
    order: 99,
  };
}

export function sanitizeBrandAssetUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return '';
}
