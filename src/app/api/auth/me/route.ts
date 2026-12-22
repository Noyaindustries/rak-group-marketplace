import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSessionFromCookies, toPublicUser } from '@/lib/auth';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cookieStore = await cookies();
  const session = getSessionFromCookies(cookieStore);
  if (!session) {
    return NextResponse.json({ user: null });
  }

  const db = await readDb();
  const user = db.authUsers.find(
    (u) =>
      u.id === session.uid ||
      (Boolean(session.email) && u.email.toLowerCase() === session.email.toLowerCase())
  );
  if (!user) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({ user: toPublicUser(user) });
}
