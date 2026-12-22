import { describe, expect, it } from 'vitest';
import { FIXTURE_DB } from '@/data/test-fixtures';
import {
  canAccessModule,
  computeAnalytics,
  getRoleBrandScope,
  parseCatalogCsv,
  toCsv,
} from './admin-helpers';
import { calculateTotals, evaluatePromoCode } from './pricing';

const productsById = new Map(FIXTURE_DB.products.map((p) => [p.id, p]));

describe('Rak Group Back-Office RBAC, Promotions, Analytics & CSV', () => {
  it('enforces RBAC module permissions and brand lock for all 8 roles', () => {
    expect(canAccessModule('super_admin', 'team')).toBe(true);
    expect(canAccessModule('super_admin', 'settings')).toBe(true);
    expect(getRoleBrandScope('super_admin')).toBe('all');

    expect(getRoleBrandScope('manager_hair')).toBe('hair');
    expect(canAccessModule('manager_hair', 'catalog')).toBe(true);
    expect(canAccessModule('manager_hair', 'team')).toBe(false);
    expect(canAccessModule('manager_hair', 'settings')).toBe(false);

    expect(getRoleBrandScope('manager_epices')).toBe('epices');
    expect(canAccessModule('manager_epices', 'catalog')).toBe(true);
    expect(canAccessModule('manager_epices', 'settings')).toBe(false);

    expect(canAccessModule('logistics', 'orders')).toBe(true);
    expect(canAccessModule('logistics', 'inventory')).toBe(true);
    expect(canAccessModule('logistics', 'promotions')).toBe(false);
    expect(canAccessModule('logistics', 'settings')).toBe(false);

    expect(canAccessModule('sav', 'sav')).toBe(true);
    expect(canAccessModule('sav', 'catalog')).toBe(false);

    expect(canAccessModule('marketing', 'content')).toBe(true);
    expect(canAccessModule('marketing', 'promotions')).toBe(true);
  });

  it('evaluates promotions with minOrder, brand scope, and look stackability rules', () => {
    const items = [
      { key: 'h1|16', id: 'h1', label: '16" · 150 %', price: 125000, qty: 1 },
      { key: 'e1|50', id: 'e1', label: '50 ml', price: 35000, qty: 1 },
      { key: 's5|39', id: 's5', label: 'Pointure 39', price: 58500, qty: 1 },
    ];
    const sub = 218500;

    // LOOKVIP is not stackable with complete look discount
    const blocked = evaluatePromoCode(
      'LOOKVIP',
      sub,
      items,
      productsById,
      FIXTURE_DB.promotions,
      true,
      FIXTURE_DB.storeSettings
    );
    expect(blocked.valid).toBe(false);

    // BIENVENUE is stackable with complete look
    const stacked = calculateTotals(items, productsById, {
      promoCode: 'BIENVENUE',
      promotions: FIXTURE_DB.promotions,
      settings: FIXTURE_DB.storeSettings,
    });
    expect(stacked.look).toBe(21850);
    expect(stacked.promo).toBe(3000);

    // HAIRGLAM applies 10% only on Rak Hair item (125 000 * 10% = 12 500)
    const hairOnly = evaluatePromoCode(
      'HAIRGLAM',
      sub,
      items,
      productsById,
      FIXTURE_DB.promotions,
      false,
      FIXTURE_DB.storeSettings
    );
    expect(hairOnly.valid).toBe(true);
    expect(hairOnly.discount).toBe(12500);
  });

  it('computes accurate group and brand-scoped analytics', () => {
    const groupStats = computeAnalytics(FIXTURE_DB, 'all');
    expect(groupStats.totalOrders).toBe(FIXTURE_DB.orders.length);
    expect(groupStats.multiBrandRate).toBeGreaterThanOrEqual(20);
    expect(groupStats.stockValue).toBeGreaterThan(0);
    expect(groupStats.monthlySeries.length).toBeGreaterThanOrEqual(3);
    expect(groupStats.monthlySeries.every((pt) => pt.orders > 0 && pt.aov > 0)).toBe(true);
    expect(groupStats.orderStatusMix).toHaveLength(5);
    expect(groupStats.segmentMix.length).toBeGreaterThanOrEqual(2);
    expect(groupStats.savResolutionRate).toBeGreaterThanOrEqual(0);
    expect(groupStats.twoFactorRate).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(groupStats.revenueGrowthPct)).toBe(true);

    const essenceStats = computeAnalytics(FIXTURE_DB, 'essence');
    expect(essenceStats.totalRevenue).toBe(groupStats.brandNet.essence);
    expect(groupStats.stockValueByBrand.epices).toBeGreaterThan(0);
  });

  it('generates RFC-4180 CSV with BOM and parses catalog CSV with validation', () => {
    const csv = toCsv(
      ['Nom', 'Note'],
      [['Ambre "Sacré"', 'Sillage;intense']]
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Ambre ""Sacré"""');
    expect(csv).toContain('"Sillage;intense"');

    const parsed = parseCatalogCsv(
      [
        'marque;categorie;nom;sous_titre;prix;stock;badge;description',
        'essence;Parfums;Oud Royal;Eau de parfum;42000;15;Nouveau;Boisé intense',
        'epices;Épices pures;Gingembre Bio;Racine moulue;5000;30;Bio;100% naturel',
        'inconnue;Test;Produit KO;;10000;5;;',
      ].join('\n')
    );
    expect(parsed.valid).toHaveLength(2);
    expect(parsed.valid[0].brand).toBe('essence');
    expect(parsed.valid[0].price).toBe(42000);
    expect(parsed.valid[1].brand).toBe('epices');
    expect(parsed.errors).toHaveLength(1);
    expect(parsed.errors[0].line).toBe(4);
  });
});
