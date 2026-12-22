import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthFormClient } from '@/components/AuthFormClient';
import { getSessionFromCookies } from '@/lib/auth';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Connexion — Rak Group',
  description:
    'Connectez-vous à votre compte unique Rak Group pour suivre vos commandes, vos favoris et vos points fidélité.',
};

function sanitizeNext(raw: string | undefined, role: 'admin' | 'customer'): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/connexion')) {
    if (raw.startsWith('/admin') && role !== 'admin') {
      return '/compte';
    }
    return raw;
  }
  return role === 'admin' ? '/admin' : '/compte';
}

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, cookieStore] = await Promise.all([searchParams, cookies()]);
  const session = getSessionFromCookies(cookieStore);
  if (session) {
    const db = await readDb();
    const user = db.authUsers.find(
      (u) =>
        u.id === session.uid ||
        (Boolean(session.email) && u.email.toLowerCase() === session.email.toLowerCase())
    );
    if (user) {
      redirect(sanitizeNext(next, user.role));
    }
  }

  return <AuthFormClient mode="login" nextPath={next} />;
}
