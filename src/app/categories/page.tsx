import type { Metadata } from 'next';
import { CategoriesClient } from '@/components/CategoriesClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Catégories — Rak Group',
  description:
    "Explorez toutes les catégories Rak'Essence, Rak Hair et Mo Sandale : parfums, brumes, perruques 100 % Remy, sandales et éditions limitées.",
};

export default async function CategoriesPage() {
  const db = await readDb();
  const sortedCategories = [...db.categories].sort(
    (a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr')
  );

  return (
    <CategoriesClient
      categories={sortedCategories}
      products={db.products.filter((p) => p.active !== false)}
    />
  );
}
