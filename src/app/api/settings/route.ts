import { NextRequest, NextResponse } from 'next/server';
import { sanitizeBrandLogoUrl } from '@/lib/branding';
import { sanitizePaymentMethods } from '@/lib/payments';
import { sanitizePublicPageContent } from '@/lib/public-page';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { StoreSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ settings: db.storeSettings });
}

export async function PUT(request: NextRequest) {
  const body = (await request.json()) as Partial<StoreSettings>;
  const actor = extractActor(request);

  const sanitized: Partial<StoreSettings> = { ...body };
  if (typeof sanitized.storeName === 'string') {
    sanitized.storeName = sanitized.storeName.trim();
  }
  if (typeof sanitized.brandName === 'string') {
    sanitized.brandName = sanitized.brandName.trim();
  }
  if (typeof sanitized.brandSubtitle === 'string') {
    sanitized.brandSubtitle = sanitized.brandSubtitle.trim();
  }
  if (typeof sanitized.brandLogo === 'string') {
    sanitized.brandLogo = sanitizeBrandLogoUrl(sanitized.brandLogo);
  }
  if (typeof sanitized.showBrandName === 'boolean') {
    sanitized.showBrandName = Boolean(sanitized.showBrandName);
  }
  if (typeof sanitized.showBrandLogo === 'boolean') {
    sanitized.showBrandLogo = Boolean(sanitized.showBrandLogo);
  }
  if (typeof sanitized.announcementBar === 'string') {
    sanitized.announcementBar = sanitized.announcementBar.trim();
  }
  if (typeof sanitized.lookDiscountRate === 'number') {
    sanitized.lookDiscountRate = Math.min(0.5, Math.max(0, sanitized.lookDiscountRate));
  }
  if (typeof sanitized.freeShippingThreshold === 'number') {
    sanitized.freeShippingThreshold = Math.max(0, Math.round(sanitized.freeShippingThreshold));
  }
  if (typeof sanitized.standardShippingFee === 'number') {
    sanitized.standardShippingFee = Math.max(0, Math.round(sanitized.standardShippingFee));
  }
  if (typeof sanitized.expressShippingFee === 'number') {
    sanitized.expressShippingFee = Math.max(0, Math.round(sanitized.expressShippingFee));
  }
  if (typeof sanitized.relayShippingFee === 'number') {
    sanitized.relayShippingFee = Math.max(0, Math.round(sanitized.relayShippingFee));
  }
  if (typeof sanitized.giftWrapFee === 'number') {
    sanitized.giftWrapFee = Math.max(0, Math.round(sanitized.giftWrapFee));
  }
  if (typeof sanitized.limitedMaxQtyPerCustomer === 'number') {
    sanitized.limitedMaxQtyPerCustomer = Math.min(10, Math.max(1, Math.round(sanitized.limitedMaxQtyPerCustomer)));
  }
  if (typeof sanitized.loyaltyFcfaPerPoint === 'number') {
    sanitized.loyaltyFcfaPerPoint = Math.max(10, Math.round(sanitized.loyaltyFcfaPerPoint));
  }
  if (typeof sanitized.defaultLowStockThreshold === 'number') {
    sanitized.defaultLowStockThreshold = Math.max(1, Math.round(sanitized.defaultLowStockThreshold));
  }
  if (typeof sanitized.codEnabled === 'boolean') {
    sanitized.codEnabled = Boolean(sanitized.codEnabled);
  }
  if (typeof sanitized.codFee === 'number') {
    sanitized.codFee = Math.max(0, Math.round(sanitized.codFee));
  }
  if (typeof sanitized.codMaxAmount === 'number') {
    sanitized.codMaxAmount = Math.max(0, Math.round(sanitized.codMaxAmount));
  }
  sanitized.codSeeded = true;
  if (Array.isArray(body.paymentMethods)) {
    sanitized.paymentMethods = sanitizePaymentMethods(body.paymentMethods);
  }
  if ('publicPage' in body) {
    sanitized.publicPage =
      body.publicPage === null || body.publicPage === undefined
        ? undefined
        : sanitizePublicPageContent(body.publicPage);
  }

  const settings = await mutateDb((db) => {
    db.storeSettings = {
      ...db.storeSettings,
      ...sanitized,
    };
    const nameLabel =
      db.storeSettings.showBrandName && db.storeSettings.brandName
        ? `Marque « ${db.storeSettings.brandName} »`
        : 'Nom de marque supprimé/masqué';
    const logoLabel =
      db.storeSettings.showBrandLogo && db.storeSettings.brandLogo
        ? 'Logo actif'
        : 'Logo supprimé/masqué';
    const activePayCount = (db.storeSettings.paymentMethods ?? []).filter((m) => m.active).length;
    appendAuditLog(db, {
      ...actor,
      module: 'settings',
      action: 'Mise à jour paramètres',
      target: db.storeSettings.storeName || db.storeSettings.brandName || 'Configuration Boutique',
      details: `${nameLabel} · ${logoLabel} · ${activePayCount} moyen(s) de paiement · Look ${Math.round(db.storeSettings.lookDiscountRate * 100)}%`,
    });
    return db.storeSettings;
  });

  return NextResponse.json({ settings });
}
