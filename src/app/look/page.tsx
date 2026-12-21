import { LookBuilderClient } from '@/components/LookBuilderClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function LookPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string }>;
}) {
  const { preset } = await searchParams;
  const db = await readDb();
  return (
    <LookBuilderClient
      products={db.products}
      initialPreset={preset}
      looks={db.looks.filter((l) => l.active)}
      lookDiscountRate={db.storeSettings.lookDiscountEnabled ? db.storeSettings.lookDiscountRate : 0}
    />
  );
}
