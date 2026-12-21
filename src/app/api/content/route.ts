import { NextRequest, NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { BlogPost, BrandBanner, BrandId, CuratedLook, ProductReview } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    looks: db.looks,
    blogPosts: db.blogPosts,
    brandBanners: db.brandBanners,
    reviews: db.reviews,
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    resource?: 'look' | 'blog';
    look?: Partial<CuratedLook>;
    post?: Partial<BlogPost>;
  };
  const actor = extractActor(request);

  if (body.resource === 'look' && body.look) {
    const l = body.look;
    if (!l.name || !l.hairId || !l.essenceId || !l.sandaleId) {
      return NextResponse.json({ error: 'Nom et 3 produits obligatoires' }, { status: 400 });
    }
    const created = await mutateDb((db) => {
      const slug = (l.slug || l.name!)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const look: CuratedLook = {
        id: `look-${Date.now().toString(36)}`,
        slug,
        name: l.name!.trim(),
        occasion: l.occasion?.trim() || 'Événement',
        description: l.description?.trim() || '',
        hairId: l.hairId!,
        essenceId: l.essenceId!,
        sandaleId: l.sandaleId!,
        active: l.active ?? true,
      };
      db.looks.unshift(look);
      appendAuditLog(db, {
        ...actor,
        module: 'content',
        action: 'Création look prêt-à-porter',
        target: look.name,
        details: `${look.occasion}`,
      });
      return look;
    });
    return NextResponse.json({ look: created }, { status: 201 });
  }

  if (body.resource === 'blog' && body.post) {
    const p = body.post;
    if (!p.title) {
      return NextResponse.json({ error: 'Titre obligatoire' }, { status: 400 });
    }
    const created = await mutateDb((db) => {
      const slug = (p.slug || p.title!)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const post: BlogPost = {
        id: `post-${Date.now().toString(36)}`,
        title: p.title!.trim(),
        slug,
        brand: p.brand ?? 'all',
        category: p.category?.trim() || 'Conseils',
        excerpt: p.excerpt?.trim() || '',
        content: p.content?.trim() || '',
        author: p.author?.trim() || actor.actorName,
        status: p.status ?? 'Brouillon',
        publishedAt: new Date().toISOString().slice(0, 10),
      };
      db.blogPosts.unshift(post);
      appendAuditLog(db, {
        ...actor,
        module: 'content',
        action: 'Création article blog',
        target: post.title,
        details: `${post.status} (${post.brand})`,
      });
      return post;
    });
    return NextResponse.json({ post: created }, { status: 201 });
  }

  return NextResponse.json({ error: 'Ressource invalide' }, { status: 400 });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    resource?: 'look' | 'blog' | 'banner' | 'review';
    id?: string;
    brand?: BrandId;
    patch?: Partial<CuratedLook> & Partial<BlogPost> & Partial<BrandBanner> & Partial<ProductReview>;
  };
  const actor = extractActor(request);

  if (body.resource === 'look' && body.id && body.patch) {
    const updated = await mutateDb((db) => {
      const idx = db.looks.findIndex((l) => l.id === body.id);
      if (idx === -1) return null;
      db.looks[idx] = { ...db.looks[idx], ...body.patch };
      appendAuditLog(db, {
        ...actor,
        module: 'content',
        action: 'Mise à jour look',
        target: db.looks[idx].name,
        details: db.looks[idx].active ? 'Actif' : 'Masqué',
      });
      return db.looks[idx];
    });
    if (!updated) return NextResponse.json({ error: 'Look introuvable' }, { status: 404 });
    return NextResponse.json({ look: updated });
  }

  if (body.resource === 'blog' && body.id && body.patch) {
    const updated = await mutateDb((db) => {
      const idx = db.blogPosts.findIndex((p) => p.id === body.id);
      if (idx === -1) return null;
      db.blogPosts[idx] = { ...db.blogPosts[idx], ...body.patch };
      appendAuditLog(db, {
        ...actor,
        module: 'content',
        action: 'Mise à jour article',
        target: db.blogPosts[idx].title,
        details: db.blogPosts[idx].status,
      });
      return db.blogPosts[idx];
    });
    if (!updated) return NextResponse.json({ error: 'Article introuvable' }, { status: 404 });
    return NextResponse.json({ post: updated });
  }

  if (body.resource === 'banner' && body.brand && body.patch) {
    const updated = await mutateDb((db) => {
      const idx = db.brandBanners.findIndex((b) => b.brand === body.brand);
      if (idx === -1) return null;
      db.brandBanners[idx] = { ...db.brandBanners[idx], ...body.patch };
      appendAuditLog(db, {
        ...actor,
        module: 'content',
        action: 'Mise à jour bannière marque',
        target: body.brand!,
        details: db.brandBanners[idx].headline,
      });
      return db.brandBanners[idx];
    });
    if (!updated) return NextResponse.json({ error: 'Bannière introuvable' }, { status: 404 });
    return NextResponse.json({ banner: updated });
  }

  if (body.resource === 'review' && body.id && body.patch) {
    const updated = await mutateDb((db) => {
      const idx = db.reviews.findIndex((r) => r.id === body.id);
      if (idx === -1) return null;
      db.reviews[idx] = { ...db.reviews[idx], ...body.patch };
      appendAuditLog(db, {
        ...actor,
        module: 'content',
        action: 'Modération avis',
        target: `${db.reviews[idx].productName} (${db.reviews[idx].authorName})`,
        details: db.reviews[idx].status,
      });
      return db.reviews[idx];
    });
    if (!updated) return NextResponse.json({ error: 'Avis introuvable' }, { status: 404 });
    return NextResponse.json({ review: updated });
  }

  return NextResponse.json({ error: 'Requête invalide' }, { status: 400 });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const resource = searchParams.get('resource');
  const id = searchParams.get('id');
  if (!id || !resource) return NextResponse.json({ error: 'Paramètres manquants' }, { status: 400 });

  const actor = extractActor(request);
  const removed = await mutateDb((db) => {
    if (resource === 'look') {
      const idx = db.looks.findIndex((l) => l.id === id);
      if (idx === -1) return null;
      const [item] = db.looks.splice(idx, 1);
      appendAuditLog(db, { ...actor, module: 'content', action: 'Suppression look', target: item.name, details: 'Supprimé' });
      return item;
    }
    if (resource === 'blog') {
      const idx = db.blogPosts.findIndex((p) => p.id === id);
      if (idx === -1) return null;
      const [item] = db.blogPosts.splice(idx, 1);
      appendAuditLog(db, { ...actor, module: 'content', action: 'Suppression article', target: item.title, details: 'Supprimé' });
      return item;
    }
    return null;
  });

  if (!removed) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  return NextResponse.json({ deleted: id });
}
