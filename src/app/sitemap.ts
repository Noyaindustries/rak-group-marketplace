import type { MetadataRoute } from 'next';
import { getActiveBrands } from '@/lib/brands';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://rakgroup.com';
  const db = await readDb();
  const now = new Date();

  const staticRoutes = [
    '',
    '/categories',
    '/look',
    '/offres',
    '/blog',
    '/maison',
    '/aide',
    '/recherche',
    '/connexion',
    '/inscription',
    '/mentions-legales',
    '/cgv',
    '/confidentialite',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const brandRoutes = getActiveBrands(db.brands).map((b) => ({
    url: `${baseUrl}/marques/${b.id}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  }));

  const productRoutes = db.products.map((p) => ({
    url: `${baseUrl}/produits/${p.id}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...brandRoutes, ...productRoutes];
}
