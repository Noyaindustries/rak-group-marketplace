import { CartClient } from '@/components/CartClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function PanierPage() {
  const db = await readDb();
  return (
    <CartClient
      products={db.products}
      promotions={db.promotions}
      settings={db.storeSettings}
    />
  );
}
