import { HelpCenterClient } from '@/components/HelpCenterClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function AidePage() {
  const db = await readDb();
  return (
    <HelpCenterClient
      freeShippingThreshold={db.storeSettings.freeShippingThreshold}
      lookDiscountRate={db.storeSettings.lookDiscountRate}
    />
  );
}
