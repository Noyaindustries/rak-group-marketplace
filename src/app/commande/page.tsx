import { Suspense } from 'react';
import { CheckoutClient } from '@/components/CheckoutClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function CommandePage() {
  const db = await readDb();
  return (
    <Suspense fallback={<div className="container" style={{ padding: 60 }}>Chargement…</div>}>
      <CheckoutClient
        products={db.products}
        promotions={db.promotions}
        settings={db.storeSettings}
      />
    </Suspense>
  );
}
