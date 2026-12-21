import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { FlashSale, Promotion } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ promotions: db.promotions, flashSales: db.flashSales });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    kind?: 'promo' | 'flash';
    promotion?: Partial<Promotion>;
    flashSale?: Partial<FlashSale>;
  };
  const actor = extractActor(request);

  if (body.kind === 'flash' && body.flashSale) {
    const f = body.flashSale;
    if (!f.name || !f.discountPercent) {
      return NextResponse.json({ error: 'Nom et remise % requis' }, { status: 400 });
    }
    const flashName = f.name.trim();
    const created = await mutateDb((db) => {
      const flash: FlashSale = {
        id: `flash-${Date.now().toString(36)}`,
        name: flashName,
        brand: f.brand ?? 'all',
        discountPercent: Math.max(1, Math.min(90, Number(f.discountPercent))),
        productIds: Array.isArray(f.productIds) ? f.productIds : [],
        startsAt: f.startsAt || new Date().toISOString().slice(0, 16),
        endsAt: f.endsAt || '2026-12-31T23:59',
        active: f.active ?? true,
      };
      db.flashSales.unshift(flash);
      appendAuditLog(db, {
        ...actor,
        module: 'promotions',
        action: 'Création vente flash',
        target: flash.name,
        details: `−${flash.discountPercent} % (${flash.brand})`,
      });
      return flash;
    });
    return NextResponse.json({ flashSale: created }, { status: 201 });
  }

  const p = body.promotion ?? (body as Partial<Promotion>);
  if (!p.code || !p.name) {
    return NextResponse.json({ error: 'Code et libellé requis' }, { status: 400 });
  }

  const created = await mutateDb((db) => {
    const promo: Promotion = {
      id: `promo-${Date.now().toString(36)}`,
      code: p.code!.trim().toUpperCase(),
      name: p.name!.trim(),
      type: p.type ?? 'fixed',
      value: Math.max(0, Number(p.value ?? 0)),
      minOrder: Math.max(0, Number(p.minOrder ?? 0)),
      scope: p.scope ?? 'all',
      stackableWithLook: Boolean(p.stackableWithLook),
      maxUses: p.maxUses === null || p.maxUses === undefined ? null : Math.max(1, Number(p.maxUses)),
      usedCount: 0,
      startsAt: p.startsAt || new Date().toISOString().slice(0, 10),
      endsAt: p.endsAt || '2027-12-31',
      active: p.active ?? true,
      createdAt: new Date().toISOString(),
    };
    db.promotions.unshift(promo);
    appendAuditLog(db, {
      ...actor,
      module: 'promotions',
      action: 'Création code promo',
      target: promo.code,
      details: `${promo.name} (${promo.type})`,
    });
    return promo;
  });

  return NextResponse.json({ promotion: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    kind?: 'promo' | 'flash';
    id?: string;
    patch?: Partial<Promotion> & Partial<FlashSale>;
  };
  if (!body.id || !body.patch) {
    return NextResponse.json({ error: 'Identifiant et données requis' }, { status: 400 });
  }
  const actor = extractActor(request);

  if (body.kind === 'flash') {
    const updated = await mutateDb((db) => {
      const idx = db.flashSales.findIndex((f) => f.id === body.id);
      if (idx === -1) return null;
      db.flashSales[idx] = { ...db.flashSales[idx], ...(body.patch as Partial<FlashSale>) };
      appendAuditLog(db, {
        ...actor,
        module: 'promotions',
        action: 'Mise à jour vente flash',
        target: db.flashSales[idx].name,
        details: `Statut : ${db.flashSales[idx].active ? 'Active' : 'En pause'}`,
      });
      return db.flashSales[idx];
    });
    if (!updated) return NextResponse.json({ error: 'Vente flash introuvable' }, { status: 404 });
    return NextResponse.json({ flashSale: updated });
  }

  const updated = await mutateDb((db) => {
    const idx = db.promotions.findIndex((p) => p.id === body.id);
    if (idx === -1) return null;
    db.promotions[idx] = { ...db.promotions[idx], ...(body.patch as Partial<Promotion>) };
    appendAuditLog(db, {
      ...actor,
      module: 'promotions',
      action: 'Mise à jour code promo',
      target: db.promotions[idx].code,
      details: `Statut : ${db.promotions[idx].active ? 'Actif' : 'Désactivé'}`,
    });
    return db.promotions[idx];
  });
  if (!updated) return NextResponse.json({ error: 'Code promo introuvable' }, { status: 404 });
  return NextResponse.json({ promotion: updated });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const kind = searchParams.get('kind') || 'promo';
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 });

  const actor = extractActor(request);
  const removed = await mutateDb((db) => {
    if (kind === 'flash') {
      const idx = db.flashSales.findIndex((f) => f.id === id);
      if (idx === -1) return null;
      const [item] = db.flashSales.splice(idx, 1);
      appendAuditLog(db, {
        ...actor,
        module: 'promotions',
        action: 'Suppression vente flash',
        target: item.name,
        details: 'Supprimée',
      });
      return item;
    }
    const idx = db.promotions.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const [item] = db.promotions.splice(idx, 1);
    appendAuditLog(db, {
      ...actor,
      module: 'promotions',
      action: 'Suppression code promo',
      target: item.code,
      details: 'Supprimé',
    });
    return item;
  });

  if (!removed) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  return NextResponse.json({ deleted: id });
}
