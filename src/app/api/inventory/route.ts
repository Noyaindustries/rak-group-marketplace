import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb } from '@/lib/store';

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    action?: 'adjust' | 'bulk_restock' | 'toggle_size_out' | 'toggle_preorder' | 'notify_alert' | 'add_alert';
    productId?: string;
    productIds?: string[];
    delta?: number;
    newStock?: number;
    reason?: string;
    size?: number;
    preorder?: boolean;
    preorderDate?: string;
    alertId?: string;
    variantLabel?: string;
    email?: string;
  };

  const actor = extractActor(request);

  if (body.action === 'adjust' && body.productId) {
    const updated = await mutateDb((db) => {
      const product = db.products.find((p) => p.id === body.productId);
      if (!product) return null;
      const previousStock = product.stock;
      const nextStock =
        typeof body.newStock === 'number'
          ? Math.max(0, Math.round(body.newStock))
          : Math.max(0, previousStock + Math.round(body.delta ?? 0));
      const delta = nextStock - previousStock;
      product.stock = nextStock;
      if (product.limited) {
        product.limited.left = Math.min(product.limited.total, nextStock);
      }

      db.stockMovements.unshift({
        id: `sm-${Date.now().toString(36)}`,
        productId: product.id,
        productName: product.name,
        brand: product.brand,
        type: delta >= 0 ? 'restock' : 'adjustment',
        delta,
        previousStock,
        newStock: nextStock,
        reason: body.reason?.trim() || 'Ajustement manuel',
        actor: actor.actorName,
        createdAt: new Date().toISOString(),
      });

      appendAuditLog(db, {
        ...actor,
        module: 'inventory',
        action: 'Ajustement stock',
        target: product.name,
        details: `${previousStock} → ${nextStock} (${delta >= 0 ? `+${delta}` : delta}) · ${body.reason || 'Manuel'}`,
      });

      return { product, movement: db.stockMovements[0] };
    });

    if (!updated) return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
    return NextResponse.json(updated);
  }

  if (body.action === 'bulk_restock' && Array.isArray(body.productIds) && body.productIds.length > 0) {
    const delta = Math.max(1, Math.round(body.delta ?? 10));
    const result = await mutateDb((db) => {
      const updatedProducts = [];
      for (const pid of body.productIds!) {
        const product = db.products.find((p) => p.id === pid);
        if (!product) continue;
        const previousStock = product.stock;
        product.stock += delta;
        if (product.limited) {
          product.limited.left = Math.min(product.limited.total, product.stock);
        }
        db.stockMovements.unshift({
          id: `sm-${Date.now().toString(36)}-${pid}`,
          productId: product.id,
          productName: product.name,
          brand: product.brand,
          type: 'restock',
          delta,
          previousStock,
          newStock: product.stock,
          reason: body.reason?.trim() || 'Réassort groupé',
          actor: actor.actorName,
          createdAt: new Date().toISOString(),
        });
        updatedProducts.push(product);
      }
      appendAuditLog(db, {
        ...actor,
        module: 'inventory',
        action: 'Réassort groupé',
        target: `${updatedProducts.length} produit(s)`,
        details: `+${delta} unités par produit`,
      });
      return updatedProducts;
    });
    return NextResponse.json({ updatedCount: result.length, products: result });
  }

  if (body.action === 'toggle_size_out' && body.productId && typeof body.size === 'number') {
    const updated = await mutateDb((db) => {
      const product = db.products.find((p) => p.id === body.productId);
      if (!product) return null;
      const currentOut = product.out ?? [];
      const exists = currentOut.includes(body.size!);
      product.out = exists ? currentOut.filter((s) => s !== body.size) : [...currentOut, body.size!];

      appendAuditLog(db, {
        ...actor,
        module: 'inventory',
        action: 'Disponibilité pointure',
        target: `${product.name} · ${body.size}`,
        details: exists ? 'Pointure remise en stock' : 'Pointure marquée épuisée',
      });
      return product;
    });
    if (!updated) return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
    return NextResponse.json({ product: updated });
  }

  if (body.action === 'toggle_preorder' && body.productId) {
    const updated = await mutateDb((db) => {
      const product = db.products.find((p) => p.id === body.productId);
      if (!product) return null;
      product.preorder = Boolean(body.preorder);
      product.preorderDate = body.preorder ? body.preorderDate || 'Sous 10 jours' : undefined;

      appendAuditLog(db, {
        ...actor,
        module: 'inventory',
        action: 'Statut précommande',
        target: product.name,
        details: product.preorder ? `Précommande activée (${product.preorderDate})` : 'Précommande désactivée',
      });
      return product;
    });
    if (!updated) return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
    return NextResponse.json({ product: updated });
  }

  if (body.action === 'notify_alert' && body.alertId) {
    const updated = await mutateDb((db) => {
      const alert = db.stockAlerts.find((a) => a.id === body.alertId);
      if (!alert) return null;
      alert.notified = true;
      appendAuditLog(db, {
        ...actor,
        module: 'inventory',
        action: 'Alerte réassort envoyée',
        target: `${alert.productName} (${alert.variantLabel})`,
        details: `Cliente notifiée : ${alert.email}`,
      });
      return alert;
    });
    if (!updated) return NextResponse.json({ error: 'Alerte introuvable' }, { status: 404 });
    return NextResponse.json({ alert: updated });
  }

  if (body.action === 'add_alert' && body.productId && body.email) {
    const created = await mutateDb((db) => {
      const product = db.products.find((p) => p.id === body.productId);
      if (!product) return null;
      const alert = {
        id: `al-${Date.now().toString(36)}`,
        productId: product.id,
        productName: product.name,
        brand: product.brand,
        variantLabel: body.variantLabel || 'Standard',
        email: body.email!.trim(),
        notified: false,
        createdAt: new Date().toISOString(),
      };
      db.stockAlerts.unshift(alert);
      return alert;
    });
    if (!created) return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
    return NextResponse.json({ alert: created }, { status: 201 });
  }

  return NextResponse.json({ error: 'Action inventaire invalide' }, { status: 400 });
}
