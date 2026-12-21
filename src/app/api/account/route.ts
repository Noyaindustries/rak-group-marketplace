import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromCookies, hashPassword, toPublicUser, verifyPassword } from '@/lib/auth';
import { mutateDb, readDb } from '@/lib/store';
import type {
  BeautyProfile,
  CustomerAddress,
  CustomerPreferences,
  Promotion,
  PublicAuthUser,
} from '@/lib/types';

const DEFAULT_PREFERENCES: CustomerPreferences = {
  preferredShipping: 'standard',
  giftWrapByDefault: false,
  newsletterFrequency: 'launches',
};

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  const cookieStore = await cookies();
  const session = getSessionFromCookies(cookieStore);
  const authUser = session ? db.authUsers.find((u) => u.id === session.uid) : undefined;

  const activeCustomer =
    (session?.email &&
      db.customers.find((c) => c.email.toLowerCase() === session.email.toLowerCase())) ||
    db.customers[0];

  return NextResponse.json({
    beautyProfile: db.beautyProfile,
    addresses: db.addresses,
    loyaltyPoints: db.loyaltyPoints,
    promotions: db.promotions.filter((p) => p.active),
    consents: activeCustomer?.consents ?? { newsletter: true, sms: true, profiling: true },
    preferences: { ...DEFAULT_PREFERENCES, ...(activeCustomer?.preferences ?? {}) },
    user: authUser ? toPublicUser(authUser) : null,
  });
}

export async function PUT(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = getSessionFromCookies(cookieStore);
    const body = (await request.json()) as {
      beautyProfile?: BeautyProfile;
      newAddress?: Omit<CustomerAddress, 'id'>;
      defaultAddressId?: string;
      deleteAddressId?: string;
      redeemPoints?: { points: number };
      updateProfileInfo?: { fullName?: string; phone?: string; city?: string };
      consents?: { newsletter: boolean; sms: boolean; profiling: boolean };
      preferences?: CustomerPreferences;
      changePassword?: { currentPassword: string; newPassword: string };
    };

    const result = await mutateDb((db) => {
      let createdVoucher: Promotion | undefined;
      let updatedUser: PublicAuthUser | null = null;
      let passwordUpdated = false;

      if (body.beautyProfile) {
        db.beautyProfile = body.beautyProfile;
      }

      if (body.newAddress) {
        const id = `addr-${Date.now().toString(36)}`;
        if (body.newAddress.isDefault) {
          db.addresses.forEach((a) => (a.isDefault = false));
        }
        db.addresses.push({ ...body.newAddress, id });
      }

      if (body.defaultAddressId) {
        db.addresses.forEach((a) => {
          a.isDefault = a.id === body.defaultAddressId;
        });
      }

      if (body.deleteAddressId) {
        const idx = db.addresses.findIndex((a) => a.id === body.deleteAddressId);
        if (idx !== -1) {
          const wasDefault = db.addresses[idx].isDefault;
          db.addresses.splice(idx, 1);
          if (wasDefault && db.addresses.length > 0) {
            db.addresses[0].isDefault = true;
          }
        }
      }

      if (body.redeemPoints) {
        const pts = Number(body.redeemPoints.points);
        const rewardMap: Record<number, number> = { 500: 5000, 1000: 12000 };
        const valueFcfa = rewardMap[pts] ?? (pts >= 500 ? Math.round(pts * 10) : 0);

        if (!Number.isFinite(pts) || pts < 500 || valueFcfa <= 0) {
          return { error: 'Palier minimum de 500 points requis.' as const, status: 400 as const };
        }
        if (db.loyaltyPoints < pts) {
          return { error: 'Solde de points fidélité insuffisant.' as const, status: 400 as const };
        }

        db.loyaltyPoints -= pts;
        const code = `FID-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const now = new Date();
        const end = new Date(now.getTime() + 90 * 86400000);
        createdVoucher = {
          id: `promo-${Date.now().toString(36)}`,
          code,
          name: `Bon Fidélité ${valueFcfa.toLocaleString('fr-FR')} FCFA`,
          type: 'fixed',
          value: valueFcfa,
          minOrder: valueFcfa * 2,
          scope: 'all',
          stackableWithLook: true,
          maxUses: 1,
          usedCount: 0,
          startsAt: now.toISOString().slice(0, 10),
          endsAt: end.toISOString().slice(0, 10),
          active: true,
          createdAt: now.toISOString(),
        };
        db.promotions.unshift(createdVoucher);
      }

      if (body.updateProfileInfo) {
        const targetEmail = session?.email?.toLowerCase();
        const authUser = session
          ? db.authUsers.find((u) => u.id === session.uid)
          : undefined;
        if (authUser) {
          if (body.updateProfileInfo.fullName?.trim()) {
            authUser.fullName = body.updateProfileInfo.fullName.trim();
          }
          if (typeof body.updateProfileInfo.phone === 'string') {
            authUser.phone = body.updateProfileInfo.phone.trim();
          }
          if (typeof body.updateProfileInfo.city === 'string' && body.updateProfileInfo.city.trim()) {
            authUser.city = body.updateProfileInfo.city.trim();
          }
          updatedUser = toPublicUser(authUser);
        }

        const cust =
          (targetEmail && db.customers.find((c) => c.email.toLowerCase() === targetEmail)) ||
          db.customers[0];
        if (cust) {
          if (body.updateProfileInfo.fullName?.trim()) {
            cust.fullName = body.updateProfileInfo.fullName.trim();
          }
          if (typeof body.updateProfileInfo.phone === 'string') {
            cust.phone = body.updateProfileInfo.phone.trim();
          }
          if (typeof body.updateProfileInfo.city === 'string' && body.updateProfileInfo.city.trim()) {
            cust.city = body.updateProfileInfo.city.trim();
          }
        }
      }

      if (body.consents) {
        const targetEmail = session?.email?.toLowerCase();
        const cust =
          (targetEmail && db.customers.find((c) => c.email.toLowerCase() === targetEmail)) ||
          db.customers[0];
        if (cust) {
          cust.consents = { ...body.consents };
        }
      }

      if (body.preferences) {
        const targetEmail = session?.email?.toLowerCase();
        const cust =
          (targetEmail && db.customers.find((c) => c.email.toLowerCase() === targetEmail)) ||
          db.customers[0];
        if (cust) {
          cust.preferences = {
            ...DEFAULT_PREFERENCES,
            ...body.preferences,
          };
        }
      }

      if (body.changePassword) {
        if (!session) {
          return {
            error: 'Connectez-vous à votre compte pour modifier votre mot de passe.' as const,
            status: 401 as const,
          };
        }
        const authUser = db.authUsers.find((u) => u.id === session.uid);
        if (!authUser) {
          return { error: 'Compte introuvable.' as const, status: 404 as const };
        }
        const currentPwd = body.changePassword.currentPassword || '';
        const newPwd = (body.changePassword.newPassword || '').trim();
        if (!verifyPassword(currentPwd, authUser.passwordHash)) {
          return { error: 'Le mot de passe actuel est incorrect.' as const, status: 400 as const };
        }
        if (newPwd.length < 8) {
          return {
            error: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' as const,
            status: 400 as const,
          };
        }
        authUser.passwordHash = hashPassword(newPwd);
        passwordUpdated = true;
      }

      if (!updatedUser && session) {
        const u = db.authUsers.find((usr) => usr.id === session.uid);
        if (u) updatedUser = toPublicUser(u);
      }

      const activeCustomer =
        (session?.email &&
          db.customers.find((c) => c.email.toLowerCase() === session.email.toLowerCase())) ||
        db.customers[0];

      return {
        beautyProfile: db.beautyProfile,
        addresses: db.addresses,
        loyaltyPoints: db.loyaltyPoints,
        promotions: db.promotions.filter((p) => p.active),
        createdVoucher,
        consents: activeCustomer?.consents ?? { newsletter: true, sms: true, profiling: true },
        preferences: { ...DEFAULT_PREFERENCES, ...(activeCustomer?.preferences ?? {}) },
        passwordUpdated,
        user: updatedUser,
      };
    });

    if ('error' in result && result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Mise à jour du compte impossible.' },
      { status: 400 }
    );
  }
}
