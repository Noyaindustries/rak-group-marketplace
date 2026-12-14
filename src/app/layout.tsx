import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { MarketplaceProvider } from '@/components/MarketplaceContext';
import { resolveBrandIdentity } from '@/lib/branding';
import { getActiveBrands } from '@/lib/brands';
import { readDb } from '@/lib/store';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://rakgroup.com';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#FAF6F1',
};

export async function generateMetadata(): Promise<Metadata> {
  const db = readDb();
  const branding = resolveBrandIdentity(db.storeSettings);
  const activeBrands = getActiveBrands(db.brands);
  const brandNames = activeBrands.map((b) => b.name).join(', ');
  const titleBase = branding.fullName || branding.name || 'Boutique Officielle';
  const descPrefix = branding.fullName || branding.name || 'Notre maison';

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: `${titleBase} | Boutique Multi-Marques`,
      template: `%s | ${titleBase}`,
    },
    description: `${descPrefix} réunit ${brandNames} : un compte unique, un seul panier et un seul paiement.`,
    keywords: [
      ...(branding.name ? [branding.name] : []),
      ...(branding.subtitle ? [branding.subtitle] : []),
      ...activeBrands.map((b) => b.name),
      'parfum',
      'perruques Remy',
      'sandales cuir',
      'épices bio',
      'marketplace FCFA',
    ],
    openGraph: {
      title: `${titleBase} | Nos univers d'exception`,
      description: `${brandNames} réunis dans un seul panier (−10 % dès 3 marques).`,
      type: 'website',
      locale: 'fr_FR',
      siteName: titleBase,
    },
    twitter: {
      card: 'summary_large_image',
      title: titleBase,
      description: `Un compte unique, un seul panier, un seul paiement pour ${brandNames}.`,
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const db = readDb();
  return (
    <html lang="fr" className={jakarta.variable}>
      <body>
        <MarketplaceProvider
          products={db.products}
          announcementBar={db.storeSettings.announcementBar}
          storeSettings={db.storeSettings}
          brands={db.brands}
        >
          {children}
        </MarketplaceProvider>
      </body>
    </html>
  );
}
