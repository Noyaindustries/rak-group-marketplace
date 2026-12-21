import { notFound } from 'next/navigation';
import { ProductDetailClient } from '@/components/ProductDetailClient';
import { getActiveBrands, getBrandOrFallback } from '@/lib/brands';
import { priceFrom } from '@/lib/pricing';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = await readDb();
  const product = db.products.find((p) => p.id === id);
  if (!product) notFound();

  const productBrand = getBrandOrFallback(product.brand, db.brands);
  const complements = getActiveBrands(db.brands)
    .filter((b) => b.id !== product.brand)
    .flatMap((b) =>
      db.products.filter((p) => p.brand === b.id && p.active !== false).slice(0, 2)
    );
  const reviews = db.reviews.filter(
    (r) => r.productId === product.id && r.status === 'Approuvé'
  );

  const schemaJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.desc,
    brand: {
      '@type': 'Brand',
      name: productBrand.name,
    },
    sku: product.sku ?? product.id,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'XOF',
      price: priceFrom(product),
      availability:
        product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
    aggregateRating:
      product.reviews > 0
        ? {
            '@type': 'AggregateRating',
            ratingValue: product.rating,
            reviewCount: product.reviews,
          }
        : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaJsonLd) }}
      />
      <ProductDetailClient
        product={product}
        complements={complements}
        initialReviews={reviews}
        settings={db.storeSettings}
      />
    </>
  );
}
