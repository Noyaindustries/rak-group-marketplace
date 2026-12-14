import { NextRequest, NextResponse } from 'next/server';
import {
  calculateTotals,
  computeBrandBreakdown,
  PAYMENT_OPTIONS,
  SHIPPING_OPTIONS,
} from '@/lib/pricing';
import { appendAuditLog, mutateDb, readDb } from '@/lib/store';
import type { BrandId, CartItem, Order, OrderItemSnapshot, PaymentId, ShippingId } from '@/lib/types';

export async function GET() {
  const db = readDb();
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
  const body = (await request.json()) as {
    items?: CartItem[];
    shipId?: ShippingId;
    payId?: PaymentId;
    payLabel?: string;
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

  if (!body.items?.length) {
    return NextResponse.json({ error: 'Le panier est vide' }, { status: 400 });
  }

  const result = mutateDb((db) => {
    const productsById = new Map(db.products.map((p) => [p.id, p]));
    const sanitizedItems: CartItem[] = [];
    const snapshots: OrderItemSnapshot[] = [];
    const orderNo = `RG-2026-${Math.floor(10550 + Math.random() * 89000)}`;

    for (const item of body.items!) {
      const product = productsById.get(item.id);
      if (!product || item.qty < 1) continue;
      sanitizedItems.push(item);
      snapshots.push({
        id: product.id,
        brand: product.brand,
        name: product.name,
        label: item.label,
        price: item.price,
        qty: item.qty,
        fulfillmentStatus: 'pending',
      });
      const prevStock = product.stock;
      product.stock = Math.max(0, product.stock - item.qty);
      if (product.limited) {
        product.limited.left = Math.max(0, product.limited.left - item.qty);
      }
      db.stockMovements.unshift({
        id: `sm-${Date.now().toString(36)}-${product.id}`,
        productId: product.id,
        productName: product.name,
        brand: product.brand,
        type: 'order',
        delta: -item.qty,
        previousStock: prevStock,
        newStock: product.stock,
        reason: `Commande ${orderNo}`,
        actor: 'Système Checkout',
        createdAt: new Date().toISOString(),
      });
    }

    if (!sanitizedItems.length) {
      return null;
    }

    const shipId: ShippingId = body.shipId ?? 'domicile';
    const payId: PaymentId = body.payId ?? 'card';
    const promoCode = body.promoCode?.trim().toUpperCase() || undefined;
    const totals = calculateTotals(sanitizedItems, productsById, {
      shipId,
      promoCode,
      promotions: db.promotions,
      settings: db.storeSettings,
    });

    if (promoCode && (totals.promo > 0 || totals.ship === 0)) {
      const promoObj = db.promotions.find((p) => p.code.toUpperCase() === promoCode);
      if (promoObj) promoObj.usedCount += 1;
    }

    const breakdown = computeBrandBreakdown(snapshots, totals.look + totals.promo);
    const shipLabel = SHIPPING_OPTIONS.find((s) => s.id === shipId)?.t ?? 'Livraison à domicile';
    const customPayMethod = (db.storeSettings.paymentMethods ?? []).find((m) => m.id === payId);
    const payLabel =
      body.payLabel?.trim() ||
      PAYMENT_OPTIONS.find((p) => p.id === payId)?.t ||
      customPayMethod?.name ||
      'Carte bancaire';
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
      action: 'Nouvelle commande',
      target: orderNo,
      details: `${order.items.length} article(s) · ${order.total} FCFA (${order.pay})`,
    });

    return order;
  });

  if (!result) {
    return NextResponse.json({ error: 'Aucun article valide dans le panier' }, { status: 400 });
  }

  return NextResponse.json({ order: result }, { status: 201 });
}
