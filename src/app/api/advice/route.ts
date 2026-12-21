import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { AdviceRequest, AdviceStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ adviceRequests: db.adviceRequests });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as Partial<AdviceRequest>;
  if (!body.firstName || !body.occasion) {
    return NextResponse.json({ error: 'Prénom et occasion requis' }, { status: 400 });
  }

  const created = await mutateDb((db) => {
    const reqItem: AdviceRequest = {
      id: `ADV-${Math.floor(1000 + Math.random() * 8999)}`,
      productName: body.productName || 'Rak Hair',
      firstName: body.firstName!,
      occasion: body.occasion!,
      texture: body.texture || 'À définir',
      channel: body.channel || 'WhatsApp',
      message: body.message || '',
      status: 'Nouvelle',
      createdAt: new Date().toISOString(),
    };
    db.adviceRequests.unshift(reqItem);
    return reqItem;
  });

  return NextResponse.json({ adviceRequest: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    id?: string;
    status?: AdviceStatus;
    assignedTo?: string;
    advisorNote?: string;
    recommendedProductId?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: 'Identifiant requis' }, { status: 400 });
  }
  const actor = extractActor(request);

  const updated = await mutateDb((db) => {
    const item = db.adviceRequests.find((a) => a.id === body.id);
    if (!item) return null;
    if (body.status) item.status = body.status;
    if (typeof body.assignedTo === 'string') item.assignedTo = body.assignedTo;
    if (typeof body.advisorNote === 'string') item.advisorNote = body.advisorNote;
    if (typeof body.recommendedProductId === 'string') {
      item.recommendedProductId = body.recommendedProductId || undefined;
    }

    appendAuditLog(db, {
      ...actor,
      module: 'sav',
      action: 'Suivi conseil Rak Hair',
      target: item.id,
      details: `${item.firstName} · Statut : ${item.status || 'Nouvelle'}`,
    });
    return item;
  });

  if (!updated) {
    return NextResponse.json({ error: 'Demande introuvable' }, { status: 404 });
  }
  return NextResponse.json({ adviceRequest: updated });
}
