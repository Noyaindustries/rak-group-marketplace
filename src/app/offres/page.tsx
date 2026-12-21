import { OffersClient } from '@/components/OffersClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function OffresPage() {
  const db = await readDb();
  return (
    <OffersClient
      products={db.products.filter((p) => p.active !== false)}
      flashSales={db.flashSales}
      promotions={db.promotions}
      settings={db.storeSettings}
    />
  );
}
