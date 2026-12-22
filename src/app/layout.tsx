import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import localFont from 'next/font/local';
import { MarketplaceProvider } from '@/components/MarketplaceContext';
import { getSessionFromCookies, toPublicUser } from '@/lib/auth';
import { resolveBrandIdentity } from '@/lib/branding';
import { getActiveBrands } from '@/lib/brands';
import { readDb } from '@/lib/store';
import './globals.css';

const jakarta = localFont({
  src: '../fonts/PlusJakartaSans-Latin.woff2',
  weight: '300 700',
  display: 'swap',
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
  const db = await readDb();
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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [db, cookieStore] = await Promise.all([readDb(), cookies()]);
  const session = getSessionFromCookies(cookieStore);
  const matchedUser = session
    ? db.authUsers.find(
        (u) =>
          u.id === session.uid ||
          (Boolean(session.email) && u.email.toLowerCase() === session.email.toLowerCase())
      )
    : undefined;
  const initialAuthUser = matchedUser ? toPublicUser(matchedUser) : null;

  return (
    <html lang="fr" className={jakarta.variable}>
      <body>
        <MarketplaceProvider
          products={db.products}
          announcementBar={db.storeSettings.announcementBar}
          storeSettings={db.storeSettings}
          brands={db.brands}
          initialAuthUser={initialAuthUser}
        >
          {children}
        </MarketplaceProvider>
      </body>
    </html>
  );
}
