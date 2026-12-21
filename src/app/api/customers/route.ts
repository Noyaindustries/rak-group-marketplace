import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { CrmCustomer } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ customers: db.customers });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as Partial<CrmCustomer>;
  if (!body.fullName || !body.email) {
    return NextResponse.json({ error: 'Nom et e-mail obligatoires' }, { status: 400 });
  }
  const actor = extractActor(request);

  const created = await mutateDb((db) => {
    const customer: CrmCustomer = {
      id: `cust-${Date.now().toString(36)}`,
      fullName: body.fullName!.trim(),
      email: body.email!.trim().toLowerCase(),
      phone: body.phone?.trim() || '',
      city: body.city?.trim() || 'Abidjan',
      country: body.country?.trim() || "Côte d'Ivoire",
      segment: body.segment ?? 'Nouvelle',
      loyaltyPoints: Number(body.loyaltyPoints ?? 0),
      beautyProfile: body.beautyProfile ?? {
        olfactoryFamilies: [],
        hairTexture: [],
        hairLength: [],
        shoeSize: [],
        occasions: [],
      },
      consents: body.consents ?? { newsletter: true, sms: false, profiling: true },
      notes: body.notes?.trim() || '',
      createdAt: new Date().toISOString(),
    };
    db.customers.unshift(customer);
    appendAuditLog(db, {
      ...actor,
      module: 'customers',
      action: 'Création fiche cliente',
      target: customer.fullName,
      details: `${customer.email} · ${customer.segment}`,
    });
    return customer;
  });

  return NextResponse.json({ customer: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    id?: string;
    patch?: Partial<CrmCustomer>;
    loyaltyDelta?: number;
    loyaltyReason?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: 'Identifiant cliente requis' }, { status: 400 });
  }
  const actor = extractActor(request);

  const updated = await mutateDb((db) => {
    const idx = db.customers.findIndex((c) => c.id === body.id);
    if (idx === -1) return null;
    const current = db.customers[idx];

    const nextCustomer: CrmCustomer = {
      ...current,
      ...(body.patch ?? {}),
      id: current.id,
    };

    if (typeof body.loyaltyDelta === 'number' && body.loyaltyDelta !== 0) {
      nextCustomer.loyaltyPoints = Math.max(
        0,
        nextCustomer.loyaltyPoints + Math.round(body.loyaltyDelta)
      );
      if (nextCustomer.email.toLowerCase() === 'mireille.k@email.com') {
        db.loyaltyPoints = nextCustomer.loyaltyPoints;
      }
    }

    if (nextCustomer.email.toLowerCase() === 'mireille.k@email.com' && body.patch?.beautyProfile) {
      db.beautyProfile = nextCustomer.beautyProfile;
    }

    db.customers[idx] = nextCustomer;

    appendAuditLog(db, {
      ...actor,
      module: 'customers',
      action: body.loyaltyDelta ? 'Ajustement fidélité' : 'Mise à jour CRM',
      target: nextCustomer.fullName,
      details: body.loyaltyDelta
        ? `${body.loyaltyDelta > 0 ? '+' : ''}${body.loyaltyDelta} pts (${body.loyaltyReason || 'Geste commercial'})`
        : `Segment : ${nextCustomer.segment}`,
    });

    return nextCustomer;
  });

  if (!updated) return NextResponse.json({ error: 'Cliente introuvable' }, { status: 404 });
  return NextResponse.json({ customer: updated });
}
