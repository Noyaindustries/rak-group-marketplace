import { getBrandOrFallback } from './brands';
import { priceFrom } from './pricing';
import type { Brand, BrandId, Product } from './types';

export type MarketplaceSort = 'relevance' | 'pop' | 'new' | 'asc' | 'desc' | 'rating';

export interface MarketplaceFilterState {
  q?: string;
  brands?: BrandId[];
  onlyNew?: boolean;
  onlyLimited?: boolean;
  onlyPromo?: boolean;
  onlyInStock?: boolean;
  onlyGifts?: boolean;
  maxPrice?: number;
  sort?: MarketplaceSort;
}

export function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const prev = new Array<number>(lb + 1);
  const curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j += 1) prev[j] = j;

  for (let i = 1; i <= la; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= lb; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= lb; j += 1) prev[j] = curr[j];
  }
  return prev[lb];
}

export function productSearchHaystack(
  product: Product,
  brandsMap?: Record<string, Brand>
): string {
  const brand = getBrandOrFallback(product.brand, brandsMap);
  return normalizeText(
    [
      product.name,
      product.sub,
      product.cat,
      product.desc,
      brand.name,
      brand.verb,
      product.family ?? '',
      product.conc ?? '',
      product.texture ?? '',
      product.hairType ?? '',
      product.material ?? '',
      product.colors ?? '',
      product.notes?.top ?? '',
      product.notes?.heart ?? '',
      product.notes?.base ?? '',
    ].join(' ')
  );
}

export function fuzzyMatchText(query: string, haystack: string): boolean {
  const nq = normalizeText(query);
  if (!nq) return true;
  const normHay = normalizeText(haystack);
  if (normHay.includes(nq)) return true;

  const queryTokens = nq.split(/\s+/).filter(Boolean);
  const hayWords = normHay.split(/[^a-z0-9]+/).filter(Boolean);

  return queryTokens.every((token) => {
    if (normHay.includes(token)) return true;
    if (token.length < 4) return false;
    const maxDist = token.length >= 7 ? 2 : 1;
    return hayWords.some((word) => {
      if (Math.abs(word.length - token.length) > maxDist) return false;
      return levenshtein(token, word) <= maxDist;
    });
  });
}

const INITIAL_SEED_IDS = new Set([
  'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  's1', 's2', 's3', 's4', 's5', 's6',
  'p1', 'p2', 'p3', 'p4',
]);

export function scoreRelevance(
  product: Product,
  query: string,
  brandsMap?: Record<string, Brand>
): number {
  const nq = normalizeText(query);
  if (!nq) {
    return INITIAL_SEED_IDS.has(product.id) ? product.reviews : 10000 + product.reviews;
  }
  const name = normalizeText(product.name);
  if (name === nq) return 1000;
  if (name.startsWith(nq)) return 700;
  if (name.includes(nq)) return 500;
  if (normalizeText(product.cat).includes(nq)) return 300;
  if (normalizeText(getBrandOrFallback(product.brand, brandsMap).name).includes(nq)) return 200;
  return 50;
}

export function filterAndSortMarketplaceProducts(
  products: Product[],
  state: MarketplaceFilterState,
  brandsMap?: Record<string, Brand>
): Product[] {
  const q = state.q?.trim() ?? '';
  const brands = state.brands ?? [];
  const sort = state.sort ?? 'relevance';

  const list = products.filter((p) => {
    if (p.active === false) return false;
    if (brands.length > 0 && !brands.includes(p.brand)) return false;
    if (state.onlyNew && p.badge !== 'Nouveau') return false;
    if (state.onlyLimited && !p.limited && p.badge !== 'Série limitée') return false;
    if (state.onlyPromo && !p.old && !(p.badge ?? '').includes('%')) return false;
    if (state.onlyInStock && p.stock <= 0) return false;
    if (
      state.onlyGifts &&
      p.cat !== 'Coffrets' &&
      p.cat !== 'Packs découverte' &&
      p.badge !== 'Idée cadeau'
    ) {
      return false;
    }
    if (typeof state.maxPrice === 'number' && priceFrom(p) > state.maxPrice) return false;
    if (q && !fuzzyMatchText(q, productSearchHaystack(p, brandsMap))) return false;
    return true;
  });

  const sorted = [...list];
  if (sort === 'asc') {
    sorted.sort((a, b) => priceFrom(a) - priceFrom(b));
  } else if (sort === 'desc') {
    sorted.sort((a, b) => priceFrom(b) - priceFrom(a));
  } else if (sort === 'rating') {
    sorted.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
  } else if (sort === 'new') {
    sorted.sort((a, b) => Number(b.badge === 'Nouveau') - Number(a.badge === 'Nouveau'));
  } else if (sort === 'pop') {
    sorted.sort((a, b) => b.reviews - a.reviews);
  } else {
    sorted.sort(
      (a, b) => scoreRelevance(b, q, brandsMap) - scoreRelevance(a, q, brandsMap) || b.reviews - a.reviews
    );
  }
  return sorted;
}
