import { NextRequest, NextResponse } from 'next/server';
import {
  COD_PAYMENT_MODES,
  calculateTotals,
  computeBrandBreakdown,
  PAYMENT_OPTIONS,
  priceFrom,
  SHIPPING_OPTIONS,
} from '@/lib/pricing';
import { appendAuditLog, mutateDb, readDb } from '@/lib/store';
import type {
  BrandId,
  CartItem,
  CodPaymentMode,
  Order,
  OrderItemSnapshot,
  PaymentId,
  ShippingId,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

function inferBrandFromCartItem(item: CartItem, availableBrands: BrandId[]): BrandId {
  if (item.brand && availableBrands.includes(item.brand)) return item.brand;
  const idLower = (item.id || '').toLowerCase();
  if (idLower.startsWith('h') && availableBrands.includes('hair')) return 'hair';
  if (idLower.startsWith('s') && availableBrands.includes('sandale')) return 'sandale';
  if (idLower.startsWith('p') && availableBrands.includes('epices')) return 'epices';
  if (idLower.startsWith('e') && availableBrands.includes('essence')) return 'essence';
  for (const b of availableBrands) {
    const prefix = b.replace(/[^a-z0-9]/gi, '').slice(0, 2).toLowerCase();
    if (prefix && idLower.startsWith(prefix)) return b;
  }
  return availableBrands[0] ?? 'essence';
}

export async function GET() {
  const db = await readDb();
  const brandTotals: Record<string, number> = {};
  for (const b of db.brands) {
    brandTotals[b.id] = 0;
  }
  let multiBrandOrders = 0;

  for (const order of db.orders) {
    if (order.breakdown.length >= 2) multiBrandOrders += 1;
    for (const line of order.breakdown) {
      brandTotals[line.brand] = Math.round(((brandTotals[line.brand] ?? 0) + line.net) * 100) / 100;
    }
  }

  return NextResponse.json({
    orders: db.orders,
    metrics: {
      orderCount: db.orders.length,
      totalRevenue: Math.round(db.orders.reduce((s, o) => s + o.total, 0) * 100) / 100,
      multiBrandOrders,
      brandTotals,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      items?: CartItem[];
      shipId?: ShippingId;
      payId?: PaymentId;
      payLabel?: string;
      isCod?: boolean;
      codMode?: CodPaymentMode;
      deliveryNote?: string;
      promoCode?: string | null;
      customerName?: string;
      email?: string;
      phone?: string;
      address?: string;
      city?: string;
      country?: string;
      giftWrap?: boolean;
      giftMessage?: string;
    };

    if (!Array.isArray(body.items) || !body.items.length) {
      return NextResponse.json({ error: 'Le panier est vide' }, { status: 400 });
    }

    const result = await mutateDb((db) => {
      const productsById = new Map(db.products.map((p) => [p.id, p]));
      const availableBrandIds = db.brands.map((b) => b.id);
      const sanitizedItems: CartItem[] = [];
      const snapshots: OrderItemSnapshot[] = [];

      let orderNo = `RG-2026-${Math.floor(10550 + Math.random() * 89000)}`;
      while (db.orders.some((o) => o.no === orderNo)) {
        orderNo = `RG-2026-${Math.floor(10550 + Math.random() * 89000)}`;
      }

      for (const item of body.items!) {
        const qty = Math.floor(Number(item.qty ?? 0));
        if (!item.id || qty < 1) continue;

        const product = productsById.get(item.id);
        if (product) {
          const itemPrice =
            Number.isFinite(Number(item.price)) && Number(item.price) > 0
              ? Math.round(Number(item.price))
              : priceFrom(product);
          const cleanItem: CartItem = {
            ...item,
            qty,
            price: itemPrice,
            name: product.name,
            brand: product.brand,
          };
          sanitizedItems.push(cleanItem);
          snapshots.push({
            id: product.id,
            brand: product.brand,
            name: product.name,
            label: item.label || product.sub || 'Standard',
            price: itemPrice,
            qty,
            fulfillmentStatus: 'pending',
          });
          const prevStock = product.stock;
          product.stock = Math.max(0, product.stock - qty);
          if (product.limited) {
            product.limited.left = Math.max(0, product.limited.left - qty);
          }
          db.stockMovements.unshift({
            id: `sm-${Date.now().toString(36)}-${product.id}`,
            productId: product.id,
            productName: product.name,
            brand: product.brand,
            type: 'order',
            delta: -qty,
            previousStock: prevStock,
            newStock: product.stock,
            reason: `Commande ${orderNo}`,
            actor: 'Système Checkout',
            createdAt: new Date().toISOString(),
          });
        } else if (Number.isFinite(Number(item.price)) && Number(item.price) > 0) {
          const itemPrice = Math.round(Number(item.price));
          const inferredBrand = inferBrandFromCartItem(item, availableBrandIds);
          const cleanItem: CartItem = {
            ...item,
            qty,
            price: itemPrice,
            brand: inferredBrand,
          };
          sanitizedItems.push(cleanItem);
          snapshots.push({
            id: item.id,
            brand: inferredBrand,
            name: item.name?.trim() || item.label || 'Article sélectionné',
            label: item.label || 'Standard',
            price: itemPrice,
            qty,
            fulfillmentStatus: 'pending',
          });
        }
      }

      if (!sanitizedItems.length) {
        return { error: 'Aucun article valide dans le panier', status: 400 as const };
      }

      const shipId: ShippingId = body.shipId ?? 'domicile';
      const payId: PaymentId = body.payId ?? 'orange-money';
      const customPayMethod = (db.storeSettings.paymentMethods ?? []).find((m) => m.id === payId);
      const isCodOrder =
        Boolean(body.isCod) ||
        payId === 'cod' ||
        payId === 'cash-delivery' ||
        customPayMethod?.category === 'cash';

      if (isCodOrder) {
        if (db.storeSettings.codEnabled === false) {
          return {
            error: 'Le paiement à la livraison est momentanément désactivé.',
            status: 400 as const,
          };
        }
        const compactPhone = (body.phone ?? '').replace(/\s+/g, '');
        if (compactPhone.length < 6) {
          return {
            error: 'Un numéro de téléphone joignable est requis pour le paiement à la livraison.',
            status: 400 as const,
          };
        }
      }

      const promoCode = body.promoCode?.trim().toUpperCase() || undefined;
      const totals = calculateTotals(sanitizedItems, productsById, {
        shipId,
        payId: isCodOrder ? 'cod' : payId,
        promoCode,
        promotions: db.promotions,
        settings: db.storeSettings,
      });

      const codMax = db.storeSettings.codMaxAmount ?? 0;
      if (isCodOrder && codMax > 0 && totals.total > codMax) {
        return {
          error: `Le paiement à la livraison est limité à ${codMax.toLocaleString('fr-FR')} FCFA.`,
          status: 400 as const,
        };
      }

      if (promoCode && (totals.promo > 0 || totals.ship === 0)) {
        const promoObj = db.promotions.find((p) => p.code.toUpperCase() === promoCode);
        if (promoObj) promoObj.usedCount += 1;
      }

      const breakdown = computeBrandBreakdown(snapshots, totals.look + totals.promo);
      const shipLabel = SHIPPING_OPTIONS.find((s) => s.id === shipId)?.t ?? 'Livraison à domicile';
      const validCodMode: CodPaymentMode =
        body.codMode === 'momo_delivery' || body.codMode === 'tpe_delivery'
          ? body.codMode
          : 'cash';
      const codModeMeta = COD_PAYMENT_MODES.find((m) => m.id === validCodMode) ?? COD_PAYMENT_MODES[0];
      const payLabel =
        body.payLabel?.trim() ||
        (isCodOrder
          ? `Paiement à la livraison (${codModeMeta.shortLabel})`
          : PAYMENT_OPTIONS.find((p) => p.id === payId)?.t ||
            customPayMethod?.name ||
            'Orange Money');
      const customerName = body.customerName?.trim() || 'Mireille Kouassi';
      const email = body.email?.trim() || 'mireille.k@email.com';

      const order: Order = {
        no: orderNo,
        date: new Date().toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
        createdAt: new Date().toISOString(),
        customerName,
        email,
        phone: body.phone?.trim() || '',
        address: body.address?.trim() || '12 rue des Lilas',
        city: body.city?.trim() || '75011 Paris',
        country: body.country?.trim() || 'France',
        items: snapshots,
        subTotal: totals.sub,
        lookDiscount: totals.look,
        promoDiscount: totals.promo,
        shippingCost: totals.ship,
        total: totals.total,
        status: 1,
        ship: shipLabel,
        pay: payLabel,
        isCod: isCodOrder || undefined,
        paymentStatus: isCodOrder ? 'cod_pending' : 'paid',
        codMode: isCodOrder ? validCodMode : undefined,
        codFee: totals.codFee > 0 ? totals.codFee : undefined,
        deliveryNote:
          isCodOrder && body.deliveryNote?.trim()
            ? body.deliveryNote.trim().slice(0, 200)
            : undefined,
        giftWrap: Boolean(body.giftWrap),
        giftMessage: body.giftWrap ? body.giftMessage?.slice(0, 250) : undefined,
        breakdown,
        promoCodeUsed: promoCode,
      };

      db.orders.unshift(order);

      const ptsPerFcfa = Math.max(1, db.storeSettings?.loyaltyFcfaPerPoint || 100);
      const earnedPoints = Math.floor(order.total / ptsPerFcfa);
      db.loyaltyPoints += earnedPoints;

      const existingCust = db.customers.find(
        (c) => c.email.toLowerCase() === email.toLowerCase()
      );
      if (existingCust) {
        existingCust.loyaltyPoints += earnedPoints;
      } else {
        db.customers.unshift({
          id: `cust-${Date.now().toString(36)}`,
          fullName: customerName,
          email,
          phone: body.phone?.trim() || '',
          city: body.city?.trim() || 'Abidjan',
          country: body.country?.trim() || "Côte d'Ivoire",
          segment: breakdown.length >= 2 ? 'VIP Multi-marques' : 'Nouvelle',
          loyaltyPoints: earnedPoints,
          beautyProfile: db.beautyProfile,
          consents: { newsletter: true, sms: false, profiling: true },
          notes: `Créée automatiquement via commande ${orderNo}.`,
          createdAt: new Date().toISOString(),
        });
      }

      appendAuditLog(db, {
        actorName: customerName,
        actorRole: 'super_admin',
        module: 'orders',
        action: isCodOrder ? 'Nouvelle commande (COD)' : 'Nouvelle commande',
        target: orderNo,
        details: `${order.items.length} article(s) · ${order.total} FCFA (${order.pay})`,
      });

      return { order };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ order: result.order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur lors de la validation de la commande.' },
      { status: 500 }
    );
  }
}
