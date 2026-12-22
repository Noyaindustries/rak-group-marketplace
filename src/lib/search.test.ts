import { describe, expect, it } from 'vitest';
import { FIXTURE_PRODUCTS } from '@/data/test-fixtures';
import {
  filterAndSortMarketplaceProducts,
  fuzzyMatchText,
  normalizeText,
} from './search';

describe('Rak Group Marketplace Search & Filters', () => {
  it('normalizes accents and supports typo-tolerant fuzzy matching', () => {
    expect(normalizeText('Ambre Sacré')).toBe('ambre sacre');
    expect(fuzzyMatchText('ambree', 'Ambre Sacré Eau de parfum')).toBe(true);
    expect(fuzzyMatchText('peruque', 'Perruque cheveux naturels')).toBe(true);
    expect(fuzzyMatchText('sandal', 'Sandale cuir tressé')).toBe(true);
  });

  it('filters by brand, limited editions, promotions, maxPrice, and sorts cleanly', () => {
    const hairOnly = filterAndSortMarketplaceProducts(FIXTURE_PRODUCTS, {
      brands: ['hair'],
      sort: 'asc',
    });
    expect(hairOnly.every((p) => p.brand === 'hair')).toBe(true);
    expect(hairOnly[0].id).toBe('h5'); // 14 500 FCFA

    const limitedOnly = filterAndSortMarketplaceProducts(FIXTURE_PRODUCTS, {
      onlyLimited: true,
    });
    expect(limitedOnly.some((p) => p.id === 's5')).toBe(true);

    const promoOnly = filterAndSortMarketplaceProducts(FIXTURE_PRODUCTS, {
      onlyPromo: true,
    });
    expect(promoOnly.some((p) => p.id === 'e5' || p.id === 's6')).toBe(true);

    const budget = filterAndSortMarketplaceProducts(FIXTURE_PRODUCTS, {
      maxPrice: 15000,
      sort: 'desc',
    });
    expect(budget.length).toBeGreaterThan(0);
    expect(budget.every((p) => p.id !== 'h1')).toBe(true);

    const typoResults = filterAndSortMarketplaceProducts(FIXTURE_PRODUCTS, {
      q: 'ambree',
    });
    expect(typoResults.some((p) => p.id === 'e1')).toBe(true);
  });
});
