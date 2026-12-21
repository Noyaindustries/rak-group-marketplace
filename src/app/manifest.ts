import type { MetadataRoute } from 'next';
import { resolveBrandIdentity } from '@/lib/branding';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const db = await readDb();
  const branding = resolveBrandIdentity(db.storeSettings);

  return {
    name: branding.fullName || branding.name || 'Boutique Officielle',
    short_name: branding.name || 'Boutique',
    description:
      "Marketplace multi-marques réunissant Rak'Essence, Rak'hair, Mô Sandales et Vos Épices 100% BIO : un compte unique, un seul panier et un seul paiement.",
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF6F1',
    theme_color: '#FAF6F1',
    lang: 'fr',
  };
}
