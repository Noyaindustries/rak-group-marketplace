import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = await readDb();
  const product = db.products.find((p) => p.id === id);
  if (!product) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }
  return NextResponse.json({ product });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as Partial<Product> & { stockReason?: string };
  const actor = extractActor(request);

  const updated = await mutateDb((db) => {
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const current = db.products[idx];
    const previousStock = current.stock;

    const merged: Product = {
      ...current,
      ...body,
      id: current.id,
      brand: body.brand ?? current.brand,
    };

    if (typeof body.badge === 'string' && !body.badge.trim()) {
      merged.badge = undefined;
    }

    if (typeof body.stock === 'number' && body.stock >= 0) {
      merged.stock = Math.round(body.stock);
      if (merged.limited) {
        merged.limited = {
          ...merged.limited,
          left: Math.min(merged.limited.total, merged.stock),
        };
      }
      if (merged.stock !== previousStock) {
        const delta = merged.stock - previousStock;
        db.stockMovements.unshift({
          id: `sm-${Date.now().toString(36)}`,
          productId: merged.id,
          productName: merged.name,
          brand: merged.brand,
          type: delta > 0 ? 'restock' : 'adjustment',
          delta,
          previousStock,
          newStock: merged.stock,
          reason: body.stockReason || 'Mise à jour fiche produit',
          actor: actor.actorName,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (typeof body.price === 'number' && body.price > 0 && current.brand !== 'sandale') {
      if (typeof merged.base === 'number') merged.base = body.price;
      else if (merged.variants?.[0]) merged.variants[0].p = body.price;
    }

    db.products[idx] = merged;

    appendAuditLog(db, {
      ...actor,
      module: 'catalog',
      action: 'Mise à jour produit',
      target: merged.name,
      details:
        merged.stock !== previousStock
          ? `Stock ${previousStock} → ${merged.stock}`
          : 'Attributs / tarifs / SEO mis à jour',
    });

    return merged;
  });

  if (!updated) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const actor = extractActor(request);

  const deleted = await mutateDb((db) => {
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const [removed] = db.products.splice(idx, 1);

    appendAuditLog(db, {
      ...actor,
      module: 'catalog',
      action: 'Suppression produit',
      target: removed.name,
      details: `ID ${removed.id} (${removed.brand}) supprimé du catalogue`,
    });

    return removed;
  });

  if (!deleted) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }
  return NextResponse.json({ deletedId: deleted.id });
}
