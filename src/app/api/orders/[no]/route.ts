import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { LineFulfillmentStatus, OrderPaymentStatus, OrderStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ no: string }> }
) {
  const { no } = await params;
  const db = await readDb();
  const order = db.orders.find((o) => o.no === no);
  if (!order) {
    return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
  }
  return NextResponse.json({ order });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ no: string }> }
) {
  const { no } = await params;
  const body = (await request.json()) as {
    status?: OrderStatus;
    paymentStatus?: OrderPaymentStatus;
    carrier?: string;
    trackingNumber?: string;
    internalNote?: string;
    itemFulfillment?: { index: number; status: LineFulfillmentStatus };
    refund?: { amount: number; reason: string; issueVoucher?: boolean };
  };

  if (body.status !== undefined && ![1, 2, 3, 4, 5].includes(body.status)) {
    return NextResponse.json({ error: 'Statut invalide' }, { status: 400 });
  }

  const actor = extractActor(request);
  const updated = await mutateDb((db) => {
    const order = db.orders.find((o) => o.no === no);
    if (!order) return null;

    const actions: string[] = [];

    if (body.status !== undefined) {
      order.status = body.status;
      actions.push(`Statut → ${body.status}`);
      if (
        body.status === 4 &&
        order.isCod &&
        order.paymentStatus !== 'cod_collected' &&
        body.paymentStatus !== 'cod_pending'
      ) {
        order.paymentStatus = 'cod_collected';
        order.codCollectedAt = new Date().toISOString();
        actions.push('Encaissement livraison confirmé');
      } else if (body.status === 5) {
        order.paymentStatus = 'refunded';
      }
    }
    if (body.paymentStatus) {
      order.paymentStatus = body.paymentStatus;
      if (body.paymentStatus === 'cod_collected') {
        order.codCollectedAt = new Date().toISOString();
        actions.push('Encaissement livraison confirmé');
      } else if (body.paymentStatus === 'cod_pending') {
        order.codCollectedAt = undefined;
        actions.push('Paiement livraison remis en attente');
      }
    }
    if (typeof body.carrier === 'string') {
      order.carrier = body.carrier;
    }
    if (typeof body.trackingNumber === 'string') {
      order.trackingNumber = body.trackingNumber;
      if (body.trackingNumber.trim()) actions.push(`Suivi ${body.trackingNumber}`);
    }
    if (typeof body.internalNote === 'string') {
      order.internalNote = body.internalNote;
    }
    if (body.itemFulfillment) {
      const targetItem = order.items[body.itemFulfillment.index];
      if (targetItem) {
        targetItem.fulfillmentStatus = body.itemFulfillment.status;
        actions.push(`${targetItem.name} → ${body.itemFulfillment.status}`);
      }
    }
    if (body.refund && body.refund.amount > 0) {
      order.refundedAmount = Math.min(
        order.total,
        (order.refundedAmount ?? 0) + Math.round(body.refund.amount)
      );
      order.refundReason = body.refund.reason || 'Remboursement back-office';
      if (order.refundedAmount >= order.total) {
        order.status = 5;
        order.paymentStatus = 'refunded';
      }
      if (body.refund.issueVoucher) {
        const voucherCode = `AVOIR-${no.slice(-4)}-${Math.floor(100 + Math.random() * 899)}`;
        order.voucherCode = voucherCode;
        db.promotions.unshift({
          id: `promo-${Date.now().toString(36)}`,
          code: voucherCode,
          name: `Avoir commande ${no}`,
          type: 'gift_card',
          value: Math.round(body.refund.amount),
          minOrder: 0,
          scope: 'all',
          stackableWithLook: true,
          maxUses: 1,
          usedCount: 0,
          startsAt: new Date().toISOString().slice(0, 10),
          endsAt: '2027-12-31',
          active: true,
          createdAt: new Date().toISOString(),
        });
        actions.push(`Avoir émis ${voucherCode}`);
      } else {
        actions.push(`Remboursement ${body.refund.amount} FCFA`);
      }
    }

    appendAuditLog(db, {
      ...actor,
      module: 'orders',
      action: 'Mise à jour commande',
      target: order.no,
      details: actions.join(' · ') || 'Informations logistiques enregistrées',
    });

    return order;
  });

  if (!updated) {
    return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
  }
  return NextResponse.json({ order: updated });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ no: string }> }
) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Accès non autorisé' }, { status: 401 });
  }

  const { no } = await params;
  const purge = request.nextUrl.searchParams.get('purge') === '1';
  const actor = extractActor(request);

  const deleted = await mutateDb((db) => {
    const idx = db.orders.findIndex((o) => o.no === no);
    if (idx === -1) return null;
    const [removed] = db.orders.splice(idx, 1);

    for (const item of removed.items) {
      const product = db.products.find((p) => p.id === item.id);
      if (product) {
        product.stock += item.qty;
        if (product.limited) {
          product.limited.left = Math.min(product.limited.total, product.limited.left + item.qty);
        }
      }
    }

    const ptsPerFcfa = Math.max(1, db.storeSettings?.loyaltyFcfaPerPoint || 100);
    const earnedPoints = Math.floor(removed.total / ptsPerFcfa);
    db.loyaltyPoints = Math.max(0, db.loyaltyPoints - earnedPoints);

    if (purge) {
      db.stockMovements = db.stockMovements.filter(
        (m) => m.reason !== `Commande ${removed.no}`
      );
      db.auditLogs = db.auditLogs.filter((l) => l.target !== removed.no);
      db.customers = db.customers.filter(
        (c) => c.notes !== `Créée automatiquement via commande ${removed.no}.`
      );
    } else {
      appendAuditLog(db, {
        ...actor,
        module: 'orders',
        action: 'Suppression commande',
        target: removed.no,
        details: `${removed.customerName} · ${removed.total} FCFA supprimée`,
      });
    }

    return removed;
  });

  if (!deleted) {
    return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
  }
  return NextResponse.json({ deletedNo: deleted.no });
}
