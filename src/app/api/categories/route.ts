import { NextResponse } from 'next/server';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { BrandId, Category } from '@/lib/types';

function slugifyCategory(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const brand = searchParams.get('brand') as BrandId | null;
  const activeOnly = searchParams.get('active') === '1';

  const db = await readDb();
  const categories = [...db.categories]
    .filter((c) => (!brand || c.brand === brand) && (!activeOnly || c.active))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr'));

  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<Category>;
    const name = body.name?.trim();
    const brand = body.brand?.trim();
    if (!name || !brand) {
      return NextResponse.json(
        { error: 'Nom et marque requis.' },
        { status: 400 }
      );
    }

    const { actorName, actorRole } = extractActor(request);
    const created = await mutateDb((db) => {
      const targetBrand = db.brands.find((b) => b.id === brand);
      if (!targetBrand) {
        return { invalidBrand: true as const };
      }
      const exists = db.categories.some(
        (c) => c.brand === brand && c.name.toLowerCase() === name.toLowerCase()
      );
      if (exists) {
        return { conflict: true as const };
      }

      const defaultImg =
        brand === 'essence'
          ? '/images/products/e1.png'
          : brand === 'hair'
            ? '/images/products/h1.png'
            : brand === 'epices'
              ? '/images/products/p1.svg'
              : brand === 'sandale'
                ? '/images/products/s1.png'
                : targetBrand.cover || targetBrand.logo || '/images/products/e1.png';

      const cat: Category = {
        id: `cat-${Date.now().toString(36)}`,
        slug: slugifyCategory(body.slug || name),
        name,
        brand,
        description: body.description?.trim() || `Sélection ${name} de la maison.`,
        image: body.image?.trim() || defaultImg,
        featured: Boolean(body.featured),
        active: body.active ?? true,
        order: typeof body.order === 'number' ? body.order : db.categories.length + 1,
      };
      db.categories.push(cat);
      if (!targetBrand.cats.includes(cat.name)) {
        targetBrand.cats = [...targetBrand.cats, cat.name];
      }
      appendAuditLog(db, {
        actorName,
        actorRole,
        module: 'catalog',
        action: 'Création catégorie',
        target: cat.name,
        details: `Nouvelle catégorie ${cat.brand} ajoutée.`,
      });
      return { conflict: false as const, invalidBrand: false as const, category: cat };
    });

    if (created.invalidBrand) {
      return NextResponse.json({ error: 'Marque introuvable.' }, { status: 400 });
    }
    if (created.conflict) {
      return NextResponse.json(
        { error: 'Une catégorie avec ce nom existe déjà pour cette marque.' },
        { status: 409 }
      );
    }

    return NextResponse.json({ category: created.category }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Création catégorie impossible.' },
      { status: 400 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<Category> & { id?: string };
    if (!body.id) {
      return NextResponse.json({ error: 'Identifiant catégorie manquant.' }, { status: 400 });
    }

    const { actorName, actorRole } = extractActor(request);
    const result = await mutateDb((db) => {
      const idx = db.categories.findIndex((c) => c.id === body.id);
      if (idx === -1) return null;

      const prev = db.categories[idx];
      const nextName = body.name?.trim() || prev.name;
      const nextBrand =
        body.brand && db.brands.some((b) => b.id === body.brand)
          ? body.brand
          : prev.brand;

      const updated: Category = {
        ...prev,
        name: nextName,
        slug: body.slug ? slugifyCategory(body.slug) : slugifyCategory(nextName),
        brand: nextBrand,
        description:
          typeof body.description === 'string' ? body.description.trim() : prev.description,
        image: typeof body.image === 'string' && body.image.trim() ? body.image.trim() : prev.image,
        featured: typeof body.featured === 'boolean' ? body.featured : prev.featured,
        active: typeof body.active === 'boolean' ? body.active : prev.active,
        order: typeof body.order === 'number' ? body.order : prev.order,
      };
      db.categories[idx] = updated;

      // Propagate category rename to existing products of that brand
      if (prev.name !== nextName) {
        for (const prod of db.products) {
          if (prod.brand === prev.brand && prod.cat === prev.name) {
            prod.cat = nextName;
          }
        }
      }

      appendAuditLog(db, {
        actorName,
        actorRole,
        module: 'catalog',
        action: 'Mise à jour catégorie',
        target: updated.name,
        details: `Statut ${updated.active ? 'Actif' : 'Masqué'} · ${updated.brand}`,
      });
      return updated;
    });

    if (!result) {
      return NextResponse.json({ error: 'Catégorie introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ category: result });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Mise à jour impossible.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Paramètre id manquant.' }, { status: 400 });
  }

  const { actorName, actorRole } = extractActor(request);
  const deleted = await mutateDb((db) => {
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const [removed] = db.categories.splice(idx, 1);
    appendAuditLog(db, {
      actorName,
      actorRole,
      module: 'catalog',
      action: 'Suppression catégorie',
      target: removed.name,
      details: `Catégorie ${removed.name} supprimée.`,
    });
    return removed;
  });

  if (!deleted) {
    return NextResponse.json({ error: 'Catégorie introuvable.' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
