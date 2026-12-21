import { Suspense } from 'react';
import { AccountClient } from '@/components/AccountClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function ComptePage() {
  const db = await readDb();
  return (
    <Suspense fallback={<div className="container" style={{ padding: 60 }}>Chargement…</div>}>
      <AccountClient
        products={db.products}
        initialOrders={db.orders}
        initialTickets={db.savTickets}
        initialAdviceRequests={db.adviceRequests}
        initialProfile={db.beautyProfile}
        initialAddresses={db.addresses}
        initialLoyaltyPoints={db.loyaltyPoints}
        initialPromotions={db.promotions.filter((p) => p.active)}
        looks={db.looks.filter((l) => l.active)}
        initialConsents={
          db.customers[0]?.consents ?? {
            newsletter: true,
            sms: true,
            profiling: true,
          }
        }
        initialPreferences={
          db.customers[0]?.preferences ?? {
            preferredShipping: 'standard',
            giftWrapByDefault: false,
            newsletterFrequency: 'launches',
          }
        }
      />
    </Suspense>
  );
}
