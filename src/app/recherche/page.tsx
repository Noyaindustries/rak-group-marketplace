import { SearchCatalogClient } from '@/components/SearchCatalogClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function RecherchePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const db = await readDb();

  return <SearchCatalogClient products={db.products} initialQuery={q} />;
}
