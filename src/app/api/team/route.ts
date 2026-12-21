import { NextRequest, NextResponse } from 'next/server';
import { hashPassword } from '@/lib/auth';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { AdminRole, StaffUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ staffUsers: db.staffUsers, auditLogs: db.auditLogs });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as Partial<StaffUser> & { password?: string };
  if (!body.name || !body.email || !body.role) {
    return NextResponse.json({ error: 'Nom, e-mail et rôle obligatoires' }, { status: 400 });
  }
  const password = typeof body.password === 'string' ? body.password : '';
  if (password && password.length < 8) {
    return NextResponse.json(
      { error: 'Le mot de passe doit contenir au moins 8 caractères.' },
      { status: 400 }
    );
  }
  const actor = extractActor(request);

  const created = await mutateDb((db) => {
    const email = body.email!.trim().toLowerCase();
    const fullName = body.name!.trim();
    const user: StaffUser = {
      id: `st-${Date.now().toString(36)}`,
      name: fullName,
      email,
      role: body.role as AdminRole,
      twoFactorEnabled: body.twoFactorEnabled ?? true,
      active: body.active ?? true,
      lastLoginAt: new Date().toISOString(),
    };
    db.staffUsers.push(user);

    if (password.length >= 8) {
      const existingAuth = db.authUsers.find((u) => u.email.toLowerCase() === email);
      const hashed = hashPassword(password);
      if (existingAuth) {
        existingAuth.fullName = fullName;
        existingAuth.role = 'admin';
        existingAuth.passwordHash = hashed;
      } else {
        db.authUsers.push({
          id: `usr-admin-${Date.now().toString(36)}`,
          fullName,
          email,
          phone: '',
          city: 'Abidjan',
          role: 'admin',
          passwordHash: hashed,
          createdAt: new Date().toISOString(),
        });
      }
    }

    appendAuditLog(db, {
      ...actor,
      module: 'team',
      action: password ? 'Création compte admin' : 'Ajout collaborateur',
      target: user.name,
      details: `Rôle : ${user.role} · 2FA ${user.twoFactorEnabled ? 'activée' : 'désactivée'}${password ? ' · Accès connexion activé' : ''}`,
    });
    return user;
  });

  return NextResponse.json({ staffUser: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as { id?: string; patch?: Partial<StaffUser> };
  if (!body.id || !body.patch) {
    return NextResponse.json({ error: 'Identifiant et patch requis' }, { status: 400 });
  }
  const actor = extractActor(request);

  const updated = await mutateDb((db) => {
    const idx = db.staffUsers.findIndex((u) => u.id === body.id);
    if (idx === -1) return null;
    db.staffUsers[idx] = { ...db.staffUsers[idx], ...body.patch };
    appendAuditLog(db, {
      ...actor,
      module: 'team',
      action: 'Modification droits / sécurité',
      target: db.staffUsers[idx].name,
      details: `Rôle ${db.staffUsers[idx].role} · 2FA ${db.staffUsers[idx].twoFactorEnabled ? 'ON' : 'OFF'} · ${db.staffUsers[idx].active ? 'Actif' : 'Suspendu'}`,
    });
    return db.staffUsers[idx];
  });

  if (!updated) return NextResponse.json({ error: 'Membre introuvable' }, { status: 404 });
  return NextResponse.json({ staffUser: updated });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 });

  const actor = extractActor(request);
  const removed = await mutateDb((db) => {
    const idx = db.staffUsers.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    const [item] = db.staffUsers.splice(idx, 1);
    const adminAuthCount = db.authUsers.filter((u) => u.role === 'admin').length;
    if (adminAuthCount > 1) {
      db.authUsers = db.authUsers.filter(
        (u) => !(u.role === 'admin' && u.email.toLowerCase() === item.email.toLowerCase())
      );
    }
    appendAuditLog(db, {
      ...actor,
      module: 'team',
      action: 'Suppression accès membre',
      target: item.name,
      details: `${item.email} retiré de l’équipe`,
    });
    return item;
  });

  if (!removed) return NextResponse.json({ error: 'Membre introuvable' }, { status: 404 });
  return NextResponse.json({ deleted: id });
}
