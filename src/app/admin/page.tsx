import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminClient } from '@/components/AdminClient';
import { getSessionFromCookies } from '@/lib/auth';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const cookieStore = await cookies();
  const session = getSessionFromCookies(cookieStore);
  const db = await readDb();

  const validAdmin =
    session &&
    session.role === 'admin' &&
    db.authUsers.some(
      (u) =>
        u.role === 'admin' &&
        (u.id === session.uid || u.email.toLowerCase() === session.email.toLowerCase())
    );

  if (!validAdmin) {
    redirect('/connexion?next=/admin');
  }

  return <AdminClient initialDb={db} />;
}
