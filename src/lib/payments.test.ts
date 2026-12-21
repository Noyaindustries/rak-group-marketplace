import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAYMENT_METHODS,
  resolvePaymentMethods,
  sanitizePaymentIconUrl,
  sanitizePaymentMethods,
  slugifyPaymentId,
} from './payments';

describe('Payment Methods Configuration', () => {
  it('falls back to the 9 default payment methods including cash on delivery when missing', () => {
    const resolved = resolvePaymentMethods(undefined);
    expect(resolved).toHaveLength(9);
    expect(resolved.map((m) => m.name)).toContain('Wave');
    expect(resolved.map((m) => m.name)).toContain('Orange Money');
    expect(resolved.map((m) => m.name)).toContain('3× sans frais');
    expect(resolved.map((m) => m.name)).toContain('Paiement à la livraison');
  });

  it('sanitizes custom payment methods, deduplicates IDs, and blocks unsafe URLs', () => {
    const list = sanitizePaymentMethods([
      {
        id: 'moov-money',
        name: 'Moov Money',
        description: 'Flooz instantané',
        category: 'momo',
        icon: 'moov-money',
        active: true,
      },
      {
        name: 'Moov Money',
        category: 'momo',
        icon: 'moov-money',
        customIconUrl: 'javascript:alert(1)',
        active: true,
      },
      {
        name: 'Djamo',
        category: 'card',
        icon: 'custom',
        customIconUrl: '/api/uploads/branding/djamo.png',
        active: true,
      },
    ]);

    expect(list).toHaveLength(3);
    expect(list[0].id).toBe('moov-money');
    expect(list[1].id).toBe('moov-money-2');
    expect(list[1].customIconUrl).toBeUndefined();
    expect(list[2].customIconUrl).toBe('/api/uploads/branding/djamo.png');
    expect(list[2].icon).toBe('custom');
  });

  it('slugifies IDs and validates custom icon URLs', () => {
    expect(slugifyPaymentId('Paiement à la livraison')).toBe('paiement-a-la-livraison');
    expect(sanitizePaymentIconUrl('/images/pay.png')).toBe('/images/pay.png');
    expect(sanitizePaymentIconUrl('https://cdn.example.com/pay.webp')).toBe(
      'https://cdn.example.com/pay.webp'
    );
    expect(sanitizePaymentIconUrl('data:text/html,bad')).toBeUndefined();
    expect(resolvePaymentMethods({ paymentMethods: [] })).toEqual([]);
    expect(DEFAULT_PAYMENT_METHODS.every((m) => m.active)).toBe(true);
  });
});
