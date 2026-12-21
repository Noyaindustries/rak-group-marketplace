import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  toPublicUser,
  verifyPassword,
} from '@/lib/auth';
import { readDb } from '@/lib/store';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    const email = body.email?.trim().toLowerCase() ?? '';
    const password = body.password ?? '';
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Veuillez renseigner votre e-mail et votre mot de passe.' },
        { status: 400 }
      );
    }

    const db = await readDb();
    const user = db.authUsers.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: 'Identifiants invalides. Vérifiez votre e-mail ou mot de passe.' },
        { status: 401 }
      );
    }

    const publicUser = toPublicUser(user);
    const maxAge = body.rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7;
    const token = signSessionToken(publicUser, maxAge);

    const isHttps =
      request.url.startsWith('https://') ||
      request.headers.get('x-forwarded-proto') === 'https';

    const response = NextResponse.json({ user: publicUser });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge,
      secure: isHttps,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Connexion impossible.' },
      { status: 400 }
    );
  }
}
