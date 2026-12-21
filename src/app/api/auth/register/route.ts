import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionToken,
  toPublicUser,
} from '@/lib/auth';
import { mutateDb } from '@/lib/store';
import type { AuthUser, CrmCustomer } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      phone?: string;
      city?: string;
      password?: string;
    };

    const fullName = body.fullName?.trim() ?? '';
    const email = body.email?.trim().toLowerCase() ?? '';
    const password = body.password ?? '';
    const phone = body.phone?.trim() ?? '';
    const city = body.city?.trim() || 'Abidjan';

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: 'Veuillez renseigner votre nom complet.' },
        { status: 400 }
      );
    }
    if (!email.includes('@') || email.length < 5) {
      return NextResponse.json(
        { error: 'Veuillez saisir une adresse e-mail valide.' },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Le mot de passe doit contenir au moins 8 caractères.' },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const exists = db.authUsers.some((u) => u.email.toLowerCase() === email);
      if (exists) {
        return { conflict: true as const };
      }

      const nowIso = new Date().toISOString();
      const newUser: AuthUser = {
        id: `usr-${Date.now().toString(36)}`,
        fullName,
        email,
        phone,
        city,
        role: 'customer',
        passwordHash: hashPassword(password),
        createdAt: nowIso,
      };
      db.authUsers.push(newUser);

      // Sync with CRM customers list if absent
      if (!db.customers.some((c) => c.email.toLowerCase() === email)) {
        const crm: CrmCustomer = {
          id: `cust-${Date.now().toString(36)}`,
          fullName,
          email,
          phone: phone || '+225 00 00 00 00',
          city,
          country: "Côte d'Ivoire",
          segment: 'Nouvelle',
          loyaltyPoints: 100,
          beautyProfile: { ...db.beautyProfile },
          consents: { newsletter: true, sms: Boolean(phone), profiling: true },
          notes: 'Compte créé via page Inscription.',
          createdAt: nowIso,
        };
        db.customers.unshift(crm);
      }

      return { conflict: false as const, user: toPublicUser(newUser) };
    });

    if (result.conflict) {
      return NextResponse.json(
        { error: 'Un compte existe déjà avec cette adresse e-mail.' },
        { status: 409 }
      );
    }

    const isHttps =
      request.url.startsWith('https://') ||
      request.headers.get('x-forwarded-proto') === 'https';

    const token = signSessionToken(result.user, 60 * 60 * 24 * 7);
    const response = NextResponse.json({ user: result.user }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      secure: isHttps,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Inscription impossible.' },
      { status: 400 }
    );
  }
}
