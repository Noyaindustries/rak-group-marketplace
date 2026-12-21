import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/store';
import type { ProductReview } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get('productId');

  const db = await readDb();
  const reviews = db.reviews.filter(
    (r) => r.status === 'Approuvé' && (!productId || r.productId === productId)
  );

  return NextResponse.json({ reviews });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    productId?: string;
    authorName?: string;
    rating?: number;
    comment?: string;
  };

  if (!body.productId || !body.authorName?.trim() || !body.comment?.trim()) {
    return NextResponse.json({ error: 'Champs avis obligatoires manquants' }, { status: 400 });
  }

  const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating ?? 5))));

  const result = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === body.productId);
    if (!product) return null;

    const review: ProductReview = {
      id: `rev-${Date.now().toString(36)}`,
      productId: product.id,
      productName: product.name,
      brand: product.brand,
      authorName: body.authorName!.trim(),
      rating,
      comment: body.comment!.trim(),
      verifiedPurchase: true,
      status: 'Approuvé',
      createdAt: new Date().toISOString(),
    };

    db.reviews.unshift(review);

    const prevTotalScore = product.rating * product.reviews;
    product.reviews += 1;
    product.rating = Math.round(((prevTotalScore + rating) / product.reviews) * 10) / 10;

    return { review, product };
  });

  if (!result) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }

  return NextResponse.json(result, { status: 201 });
}
