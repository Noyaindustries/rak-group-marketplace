import { describe, expect, it } from 'vitest';
import { FIXTURE_PRODUCTS } from '@/data/test-fixtures';
import {
  COD_PAYMENT_MODES,
  PAYMENT_OPTIONS,
  calculateTotals,
  computeBrandBreakdown,
  formatFcfa,
  recommendShoeSize,
  unitPrice,
  variantLabel,
} from './pricing';

const productsById = new Map(FIXTURE_PRODUCTS.map((p) => [p.id, p]));

describe('Rak Group business rules (FCFA)', () => {
  it('computes dynamic pricing for Rak Hair length x density', () => {
    const wig = productsById.get('h1')!;
    expect(unitPrice(wig, { v: 0, len: 0, o2: 0, size: null })).toBe(125000);
    expect(unitPrice(wig, { v: 0, len: 1, o2: 1, size: null })).toBe(125000 + 20000 + 15000);
    expect(variantLabel(wig, { v: 0, len: 1, o2: 1, size: null })).toBe('20" (51 cm) · 180 %');
  });

  it('applies 10% complete look discount only when all 3 brands are present', () => {
    const twoBrands = [
      { key: 'e1|50ml', id: 'e1', label: '50 ml', price: 35000, qty: 1 },
      { key: 's1|38', id: 's1', label: 'Pointure 38', price: 39000, qty: 1 },
    ];
    const t2 = calculateTotals(twoBrands, productsById);
    expect(t2.look).toBe(0);
    expect(t2.ship).toBe(0); // 74 000 >= 40 000 FCFA

    const threeBrands = [
      ...twoBrands,
      { key: 'h1|16', id: 'h1', label: '16" · 150 %', price: 125000, qty: 1 },
    ];
    const t3 = calculateTotals(threeBrands, productsById, { promoCode: 'BIENVENUE' });
    expect(t3.sub).toBe(199000);
    expect(t3.look).toBe(19900);
    expect(t3.promo).toBe(3000);
    expect(t3.total).toBe(176100);
  });

  it('splits discounts pro-rata across brands for back-office accounting', () => {
    const breakdown = computeBrandBreakdown(
      [
        { id: 'e1', brand: 'essence', name: 'Ambre Sacré', label: '50 ml', price: 35000, qty: 1 },
        { id: 'h1', brand: 'hair', name: 'Body Wave', label: '16"', price: 105000, qty: 1 },
      ],
      14000
    );
    expect(breakdown).toEqual([
      { brand: 'essence', gross: 35000, discountShare: 3500, net: 31500 },
      { brand: 'hair', gross: 105000, discountShare: 10500, net: 94500 },
    ]);
  });

  it('formats FCFA cleanly and recommends EU/UK/US shoe size from cm', () => {
    expect(formatFcfa(35000)).toContain('FCFA');
    expect(recommendShoeSize(24.5)).toEqual({ eu: 38, cm: 24.5, uk: 5, us: 7.5 });
    expect(recommendShoeSize(28.5)).toBeNull();
  });

  it('supports cash on delivery options and optional COD fees cleanly', () => {
    expect(PAYMENT_OPTIONS.map((o) => o.id)).toEqual(['orange-money', 'wave', 'cod']);
    expect(COD_PAYMENT_MODES.map((m) => m.id)).toEqual(['cash', 'momo_delivery', 'tpe_delivery']);

    const items = [{ key: 'e1|50ml', id: 'e1', label: '50 ml', price: 35000, qty: 1 }];

    const freeCod = calculateTotals(items, productsById, {
      shipId: 'domicile',
      payId: 'cod',
      settings: { codFee: 0 },
    });
    expect(freeCod.codFee).toBe(0);
    expect(freeCod.total).toBe(38000);

    const paidCod = calculateTotals(items, productsById, {
      shipId: 'domicile',
      payId: 'cod',
      settings: { codFee: 1500 },
    });
    expect(paidCod.codFee).toBe(1500);
    expect(paidCod.total).toBe(39500);

    const pickupCod = calculateTotals(items, productsById, {
      shipId: 'boutique',
      payId: 'cod',
      settings: { codFee: 1500 },
    });
    expect(pickupCod.codFee).toBe(0);
    expect(pickupCod.total).toBe(35000);
  });
});
