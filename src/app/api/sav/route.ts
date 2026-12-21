import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { SavTicket, SavTicketStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ tickets: db.savTickets });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as Partial<SavTicket>;
  if (!body.orderNo || !body.itemName || !body.type) {
    return NextResponse.json({ error: 'Champs obligatoires manquants' }, { status: 400 });
  }

  const ticket = await mutateDb((db) => {
    const order = db.orders.find((o) => o.no === body.orderNo);
    const matchedItem = order?.items.find((i) =>
      body.itemName!.toLowerCase().includes(i.name.toLowerCase())
    );
    const inferredBrand =
      body.brand ??
      matchedItem?.brand ??
      (body.type?.toLowerCase().includes('pointure') ? 'sandale' : undefined);

    const item: SavTicket = {
      id: `SAV-${Math.floor(2300 + Math.random() * 7600)}`,
      orderNo: body.orderNo!,
      itemName: body.itemName!,
      type: body.type!,
      reason: body.reason || 'Autre',
      comment: body.comment || '',
      status: 'Ouvert',
      brand: inferredBrand,
      customerEmail: body.customerEmail || order?.email,
      createdAt: new Date().toISOString(),
      messages: body.comment
        ? [
            {
              id: `msg-${Date.now().toString(36)}`,
              author: order?.customerName || 'Cliente',
              role: 'client',
              text: body.comment,
              createdAt: new Date().toISOString(),
            },
          ]
        : [],
    };
    db.savTickets.unshift(item);
    return item;
  });

  return NextResponse.json({ ticket }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    id?: string;
    status?: SavTicketStatus;
    hygieneSealChecked?: boolean;
    returnLabelCode?: string;
    generateLabel?: boolean;
    refundAmount?: number;
    issueVoucher?: boolean;
    replyMessage?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: 'Identifiant requis' }, { status: 400 });
  }
  const actor = extractActor(request);

  const updated = await mutateDb((db) => {
    const ticket = db.savTickets.find((t) => t.id === body.id);
    if (!ticket) return null;

    const actions: string[] = [];

    if (body.status) {
      ticket.status = body.status;
      actions.push(`Statut → ${body.status}`);
    }
    if (typeof body.hygieneSealChecked === 'boolean') {
      ticket.hygieneSealChecked = body.hygieneSealChecked;
      actions.push(`Scellé hygiène : ${body.hygieneSealChecked ? 'OK' : 'Non vérifié'}`);
    }
    if (body.generateLabel) {
      ticket.returnLabelCode = `RET-${ticket.id}-${Math.floor(100 + Math.random() * 899)}`;
      actions.push(`Étiquette ${ticket.returnLabelCode}`);
    } else if (typeof body.returnLabelCode === 'string') {
      ticket.returnLabelCode = body.returnLabelCode;
    }

    if (typeof body.refundAmount === 'number' && body.refundAmount > 0) {
      ticket.refundAmount = Math.round(body.refundAmount);
      if (body.issueVoucher) {
        const voucherCode = `SAV-${ticket.id.slice(-4)}-${Math.floor(100 + Math.random() * 899)}`;
        ticket.voucherCode = voucherCode;
        ticket.status = 'Remboursé';
        db.promotions.unshift({
          id: `promo-${Date.now().toString(36)}`,
          code: voucherCode,
          name: `Avoir SAV ${ticket.id}`,
          type: 'gift_card',
          value: ticket.refundAmount,
          minOrder: 0,
          scope: ticket.brand ?? 'all',
          stackableWithLook: true,
          maxUses: 1,
          usedCount: 0,
          startsAt: new Date().toISOString().slice(0, 10),
          endsAt: '2027-12-31',
          active: true,
          createdAt: new Date().toISOString(),
        });
        actions.push(`Avoir émis ${voucherCode} (${ticket.refundAmount} FCFA)`);
      } else {
        actions.push(`Montant validé ${ticket.refundAmount} FCFA`);
      }
    }

    if (body.replyMessage && body.replyMessage.trim()) {
      ticket.messages = ticket.messages ?? [];
      ticket.messages.push({
        id: `msg-${Date.now().toString(36)}`,
        author: actor.actorName,
        role: 'agent',
        text: body.replyMessage.trim(),
        createdAt: new Date().toISOString(),
      });
      actions.push('Réponse envoyée');
    }

    appendAuditLog(db, {
      ...actor,
      module: 'sav',
      action: 'Traitement ticket SAV',
      target: ticket.id,
      details: actions.join(' · ') || 'Mise à jour dossier SAV',
    });

    return ticket;
  });

  if (!updated) {
    return NextResponse.json({ error: 'Ticket introuvable' }, { status: 404 });
  }
  return NextResponse.json({ ticket: updated });
}
