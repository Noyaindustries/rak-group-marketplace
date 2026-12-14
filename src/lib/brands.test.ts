import { describe, expect, it } from 'vitest';
import { buildNewProduct, parseCatalogCsv } from './admin-helpers';
import {
  buildBrandMap,
  deriveBrandPalette,
  getActiveBrands,
  getBrandOrFallback,
  slugifyBrandId,
  sortBrands,
} from './brands';
import type { Brand } from './types';

describe('Dynamic Multi-Brand Helpers', () => {
  it('slugifies brand names and protects reserved routes', () => {
    expect(slugifyBrandId("Rak'Skin Bio & Éclat")).toBe('rak-skin-bio-eclat');
    expect(slugifyBrandId('admin')).toBe('marque-admin');
    expect(slugifyBrandId('all')).toBe('marque-all');
  });

  it('derives a full cohesive palette from a single hex color', () => {
    const palette = deriveBrandPalette('#27446B');
    expect(palette.color).toBe('#27446B');
    expect(palette.dark).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.soft).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.bg).toHaveLength(2);
  });

  it('resolves custom brands and returns safe fallback for unknown IDs', () => {
    const custom: Brand = {
      id: 'rak-skin',
      name: "Rak'Skin",
      shortName: 'Skin',
      logo: '',
      cover: '/images/brands/essence.png',
      verb: 'Prendre soin',
      zone: 'La peau',
      ...deriveBrandPalette('#27446B'),
      tagline: 'Éclat naturel au quotidien.',
      desc: 'Soins visage et corps.',
      cats: ['Sérums', 'Crèmes'],
      commits: [],
      returns: 'Retour sous 14 jours.',
      active: true,
      order: 5,
    };

    const map = buildBrandMap([custom]);
    expect(getBrandOrFallback('rak-skin', map).name).toBe("Rak'Skin");
    expect(getBrandOrFallback('inconnue', map).name).toBe('Inconnue');

    const hidden: Brand = { ...custom, id: 'hidden-brand', name: 'Cachée', active: false, order: 6 };
    const active = getActiveBrands(sortBrands([custom, hidden]));
    expect(active.some((b) => b.id === 'rak-skin')).toBe(true);
    expect(active.some((b) => b.id === 'hidden-brand')).toBe(false);
  });

  it('builds products and parses CSV lines for custom admin-created brands', () => {
    const customBrand: Brand = {
      id: 'rak-skin',
      name: "Rak'Skin",
      shortName: 'Skin',
      logo: '',
      cover: '/images/brands/essence.png',
      verb: 'Prendre soin',
      zone: 'La peau',
      ...deriveBrandPalette('#27446B'),
      tagline: 'Soins botaniques',
      desc: 'Gamme visage et corps',
      cats: ['Sérums', 'Crèmes'],
      commits: [],
      returns: '14 jours',
      active: true,
      order: 5,
    };

    const prod = buildNewProduct(
      {
        brand: 'rak-skin',
        cat: 'Sérums',
        name: 'Élixir Vitamine C',
        price: 18500,
        stock: 30,
      },
      0,
      customBrand
    );
    expect(prod.brand).toBe('rak-skin');
    expect(prod.price).toBe(18500);
    expect(prod.c).toBe('#27446B');

    const csv = [
      'marque;nom;prix;stock',
      'rak-skin;Crème Karité Or;14000;25',
    ].join('\n');
    const parsed = parseCatalogCsv(csv, [customBrand]);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.valid).toHaveLength(1);
    expect(parsed.valid[0].brand).toBe('rak-skin');
    expect(parsed.valid[0].cat).toBe('Sérums');
  });
});
