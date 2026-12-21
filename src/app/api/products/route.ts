import { NextRequest, NextResponse } from 'next/server';
import { buildNewProduct } from '@/lib/admin-helpers';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { BrandId, Product } from '@/lib/types';

function normalize(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const brand = searchParams.get('brand') as BrandId | null;
  const q = searchParams.get('q')?.trim() ?? '';

  const db = await readDb();
  let list = db.products;

  if (brand) {
    list = list.filter((p) => p.brand === brand);
  }
  if (q) {
    const nq = normalize(q);
    list = list.filter((p) =>
      normalize(
        [p.name, p.sub, p.cat, p.sku ?? '', p.family ?? '', p.texture ?? '', p.material ?? ''].join(' ')
      ).includes(nq)
    );
  }

  return NextResponse.json({ products: list });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as Partial<Product> & { price?: number };
  if (!body.name || !body.brand || !body.cat) {
    return NextResponse.json({ error: 'Champs obligatoires manquants' }, { status: 400 });
  }

  const actor = extractActor(request);
  const created = await mutateDb((db) => {
    const existingCount = db.products.filter((p) => p.brand === body.brand).length;
    const brandRecord = db.brands.find((b) => b.id === body.brand);
    const product = buildNewProduct(body, existingCount, brandRecord);
    db.products.unshift(product);

    db.stockMovements.unshift({
      id: `sm-${Date.now().toString(36)}`,
      productId: product.id,
      productName: product.name,
      brand: product.brand,
      type: 'restock',
      delta: product.stock,
      previousStock: 0,
      newStock: product.stock,
      reason: 'Création fiche produit',
      actor: actor.actorName,
      createdAt: new Date().toISOString(),
    });

    appendAuditLog(db, {
      ...actor,
      module: 'catalog',
      action: 'Création produit',
      target: product.name,
      details: `${product.brand} · ${product.cat} · stock initial ${product.stock}`,
    });

    return product;
  });

  return NextResponse.json({ product: created }, { status: 201 });
}
