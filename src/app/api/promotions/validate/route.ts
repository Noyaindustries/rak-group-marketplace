import { NextRequest, NextResponse } from 'next/server';
import { calculateTotals, evaluatePromoCode } from '@/lib/pricing';
import { readDb } from '@/lib/store';
import type { CartItem } from '@/lib/types';

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { code?: string; items?: CartItem[] };
  const db = await readDb();
  const productsById = new Map(db.products.map((p) => [p.id, p]));
  const items = body.items ?? [];
  const sub = items.reduce((s, i) => s + i.price * i.qty, 0);
  const totals = calculateTotals(items, productsById, {
    promotions: db.promotions,
    settings: db.storeSettings,
  });

  const evalRes = evaluatePromoCode(
    body.code,
    sub,
    items,
    productsById,
    db.promotions,
    totals.look > 0,
    db.storeSettings
  );

  return NextResponse.json(evalRes);
}
