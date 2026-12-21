import { notFound } from 'next/navigation';
import { BrandCatalogClient } from '@/components/BrandCatalogClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function BrandPage({
  params,
  searchParams,
}: {
  params: Promise<{ brand: string }>;
  searchParams: Promise<{ cat?: string }>;
}) {
  const { brand } = await params;
  const { cat } = await searchParams;
  const db = await readDb();
  const baseBrand = db.brands.find((b) => b.id === brand);
  if (!baseBrand) {
    notFound();
  }
  const brandId = baseBrand.id;
  const products = db.products.filter((p) => p.brand === brandId && p.active !== false);
  const banner = db.brandBanners.find((b) => b.brand === brandId && b.active);

  const dynamicCats = db.categories
    .filter((c) => c.brand === brandId && c.active)
    .sort((a, b) => a.order - b.order)
    .map((c) => c.name);
  const productCats = products.map((p) => p.cat).filter(Boolean);
  const mergedBrand = {
    ...baseBrand,
    cats: Array.from(new Set([...dynamicCats, ...baseBrand.cats, ...productCats])),
  };

  return (
    <BrandCatalogClient
      brand={mergedBrand}
      products={products}
      initialCategory={cat}
      banner={banner}
    />
  );
}
