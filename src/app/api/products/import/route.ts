import { NextRequest, NextResponse } from 'next/server';
import { buildNewProduct } from '@/lib/admin-helpers';
import { appendAuditLog, extractActor, mutateDb } from '@/lib/store';
import type { Product } from '@/lib/types';

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { products?: Array<Partial<Product>> };
  if (!Array.isArray(body.products) || body.products.length === 0) {
    return NextResponse.json({ error: 'Aucun produit à importer' }, { status: 400 });
  }

  const actor = extractActor(request);
  const createdList = await mutateDb((db) => {
    const inserted: Product[] = [];
    for (const item of body.products!) {
      if (!item.name || !item.brand || !item.cat) continue;
      const existingCount = db.products.filter((p) => p.brand === item.brand).length;
      const brandRecord = db.brands.find((b) => b.id === item.brand);
      const product = buildNewProduct(item, existingCount, brandRecord);
      db.products.unshift(product);
      inserted.push(product);
    }

    appendAuditLog(db, {
      ...actor,
      module: 'catalog',
      action: 'Import CSV catalogue',
      target: `${inserted.length} produit(s)`,
      details: inserted.map((p) => p.name).slice(0, 5).join(', '),
    });

    return inserted;
  });

  return NextResponse.json({ importedCount: createdList.length, products: createdList }, { status: 201 });
}
