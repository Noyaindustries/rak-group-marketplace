import { NextRequest, NextResponse } from 'next/server';
import {
  deriveBrandPalette,
  sanitizeBrandAssetUrl,
  slugifyBrandId,
  sortBrands,
} from '@/lib/brands';
import { appendAuditLog, extractActor, mutateDb, readDb } from '@/lib/store';
import type { Brand, Category } from '@/lib/types';

function slugifyCategory(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeCats(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
    return cleaned.length ? Array.from(new Set(cleaned)) : ['Nouveautés'];
  }
  if (typeof raw === 'string') {
    const cleaned = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return cleaned.length ? Array.from(new Set(cleaned)) : ['Nouveautés'];
  }
  return ['Nouveautés'];
}

function normalizeCommits(
  raw: unknown,
  brandName: string
): Array<{ icon: string; title: string; subtitle: string }> {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .filter(
        (c): c is { icon?: string; title?: string; subtitle?: string } =>
          Boolean(c && typeof c === 'object')
      )
      .map((c) => ({
        icon: typeof c.icon === 'string' && c.icon.trim() ? c.icon.trim() : 'sparkle',
        title: typeof c.title === 'string' ? c.title.trim() : '',
        subtitle: typeof c.subtitle === 'string' ? c.subtitle.trim() : '',
      }))
      .filter((c) => c.title);
    if (cleaned.length) return cleaned;
  }
  return [
    {
      icon: 'sparkle',
      title: `Sélection ${brandName}`,
      subtitle: 'Créations contrôlées avec exigence',
    },
    {
      icon: 'shield',
      title: 'Panier & paiement uniques',
      subtitle: 'Commandez avec toutes nos autres marques',
    },
    {
      icon: 'gift',
      title: 'Livraison rapide 24–72 h',
      subtitle: 'Emballage soigné & suivi en direct',
    },
  ];
}

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get('active') === '1';
  const db = await readDb();
  const list = sortBrands(db.brands).filter((b) => !activeOnly || b.active !== false);
  return NextResponse.json({ brands: list });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<Brand> & { catsText?: string };
    const name = body.name?.trim();
    if (!name) {
      return NextResponse.json(
        { error: 'Le nom de la marque est obligatoire.' },
        { status: 400 }
      );
    }

    const desiredSlug = slugifyBrandId(body.id?.trim() || name);
    if (!desiredSlug) {
      return NextResponse.json(
        { error: 'Identifiant (slug) de marque invalide.' },
        { status: 400 }
      );
    }

    const actor = extractActor(request);
    const result = await mutateDb((db) => {
      if (
        db.brands.some(
          (b) => b.id === desiredSlug || b.name.toLowerCase() === name.toLowerCase()
        )
      ) {
        return { conflict: true as const };
      }

      const palette = deriveBrandPalette(body.color || '#7A3E5C');
      const cats = normalizeCats(body.cats ?? body.catsText);
      const logo = typeof body.logo === 'string' ? sanitizeBrandAssetUrl(body.logo) : '';
      const cover =
        typeof body.cover === 'string' && sanitizeBrandAssetUrl(body.cover)
          ? sanitizeBrandAssetUrl(body.cover)
          : logo || '/images/brands/essence.png';

      const newBrand: Brand = {
        id: desiredSlug,
        name,
        shortName: body.shortName?.trim() || name,
        logo,
        cover,
        verb: body.verb?.trim() || 'Découvrir',
        zone: body.zone?.trim() || 'Collection',
        color: palette.color,
        dark: body.dark?.trim() || palette.dark,
        soft: body.soft?.trim() || palette.soft,
        bg:
          Array.isArray(body.bg) && body.bg.length === 2
            ? [body.bg[0], body.bg[1]]
            : palette.bg,
        tagline:
          body.tagline?.trim() || `L’univers ${name}, sélectionné avec soin.`,
        desc:
          body.desc?.trim() ||
          `Découvrez les créations officielles ${name} réunies dans notre boutique multi-marques.`,
        cats,
        commits: normalizeCommits(body.commits, name),
        returns:
          body.returns?.trim() ||
          'Retour sous 14 jours si le produit est neuf, non ouvert et dans son emballage d’origine.',
        active: body.active !== false,
        order:
          typeof body.order === 'number' && Number.isFinite(body.order)
            ? Math.max(1, Math.round(body.order))
            : db.brands.length + 1,
        isCore: false,
      };

      db.brands.push(newBrand);

      // Seed starter categories in db.categories for this new brand
      const baseOrder = db.categories.length + 1;
      cats.forEach((catName, idx) => {
        const exists = db.categories.some(
          (c) => c.brand === newBrand.id && c.name.toLowerCase() === catName.toLowerCase()
        );
        if (!exists) {
          const starterCat: Category = {
            id: `cat-${newBrand.id}-${Date.now().toString(36)}-${idx}`,
            slug: slugifyCategory(`${newBrand.id}-${catName}`),
            name: catName,
            brand: newBrand.id,
            description: `Collection ${catName} signée ${newBrand.name}.`,
            image: cover,
            featured: idx === 0,
            active: true,
            order: baseOrder + idx,
          };
          db.categories.push(starterCat);
        }
      });

      appendAuditLog(db, {
        ...actor,
        module: 'brands',
        action: 'Création marque',
        target: newBrand.name,
        details: `Nouvel univers /marques/${newBrand.id} · ${cats.length} catégorie(s)`,
      });

      return { conflict: false as const, brand: newBrand, brands: sortBrands(db.brands) };
    });

    if (result.conflict) {
      return NextResponse.json(
        { error: 'Une marque avec ce nom ou cet identifiant existe déjà.' },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { brand: result.brand, brands: result.brands },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Création de la marque impossible.' },
      { status: 400 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<Brand> & { catsText?: string };
    const id = body.id?.trim();
    if (!id) {
      return NextResponse.json(
        { error: 'Identifiant de marque manquant.' },
        { status: 400 }
      );
    }

    const actor = extractActor(request);
    const updated = await mutateDb((db) => {
      const idx = db.brands.findIndex((b) => b.id === id);
      if (idx === -1) return null;

      const prev = db.brands[idx];
      const nextName = body.name?.trim() || prev.name;
      const colorChanged =
        typeof body.color === 'string' &&
        body.color.trim() &&
        body.color.trim().toUpperCase() !== prev.color.toUpperCase();
      const palette = deriveBrandPalette(body.color?.trim() || prev.color);

      const nextCats =
        body.cats !== undefined || body.catsText !== undefined
          ? normalizeCats(body.cats ?? body.catsText)
          : prev.cats;

      const nextLogo =
        typeof body.logo === 'string' ? sanitizeBrandAssetUrl(body.logo) : prev.logo;
      const nextCover =
        typeof body.cover === 'string'
          ? sanitizeBrandAssetUrl(body.cover) || prev.cover
          : prev.cover;

      const nextBrand: Brand = {
        ...prev,
        name: nextName,
        shortName:
          typeof body.shortName === 'string' && body.shortName.trim()
            ? body.shortName.trim()
            : prev.shortName || nextName,
        logo: nextLogo,
        cover: nextCover,
        verb: typeof body.verb === 'string' && body.verb.trim() ? body.verb.trim() : prev.verb,
        zone: typeof body.zone === 'string' && body.zone.trim() ? body.zone.trim() : prev.zone,
        color: colorChanged ? palette.color : prev.color,
        dark: body.dark?.trim() || (colorChanged ? palette.dark : prev.dark),
        soft: body.soft?.trim() || (colorChanged ? palette.soft : prev.soft),
        bg:
          Array.isArray(body.bg) && body.bg.length === 2
            ? [body.bg[0], body.bg[1]]
            : colorChanged
              ? palette.bg
              : prev.bg,
        tagline:
          typeof body.tagline === 'string' ? body.tagline.trim() || prev.tagline : prev.tagline,
        desc: typeof body.desc === 'string' ? body.desc.trim() || prev.desc : prev.desc,
        cats: nextCats,
        commits:
          body.commits !== undefined
            ? normalizeCommits(body.commits, nextName)
            : prev.commits,
        returns:
          typeof body.returns === 'string' ? body.returns.trim() || prev.returns : prev.returns,
        active: typeof body.active === 'boolean' ? body.active : prev.active !== false,
        order:
          typeof body.order === 'number' && Number.isFinite(body.order)
            ? Math.max(1, Math.round(body.order))
            : prev.order ?? idx + 1,
      };

      db.brands[idx] = nextBrand;

      appendAuditLog(db, {
        ...actor,
        module: 'brands',
        action: 'Mise à jour marque',
        target: nextBrand.name,
        details: `Statut ${nextBrand.active ? 'Visible' : 'Masquée'} · /marques/${nextBrand.id}`,
      });

      return { brand: nextBrand, brands: sortBrands(db.brands) };
    });

    if (!updated) {
      return NextResponse.json({ error: 'Marque introuvable.' }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Mise à jour de la marque impossible.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id')?.trim();
  const force = searchParams.get('force') === '1';

  if (!id) {
    return NextResponse.json({ error: 'Paramètre id manquant.' }, { status: 400 });
  }

  const actor = extractActor(request);
  const outcome = await mutateDb((db) => {
    if (db.brands.length <= 1) {
      return { error: 'Au moins une marque doit rester active dans la boutique.', status: 400 };
    }

    const idx = db.brands.findIndex((b) => b.id === id);
    if (idx === -1) {
      return { error: 'Marque introuvable.', status: 404 };
    }

    const linkedProducts = db.products.filter((p) => p.brand === id);
    if (linkedProducts.length > 0 && !force) {
      return {
        error: `Cette marque contient encore ${linkedProducts.length} produit(s). Confirmez la suppression complète ou déplacez ces produits.`,
        status: 409,
        productCount: linkedProducts.length,
      };
    }

    const [removed] = db.brands.splice(idx, 1);
    if (force && linkedProducts.length > 0) {
      db.products = db.products.filter((p) => p.brand !== id);
    }
    db.categories = db.categories.filter((c) => c.brand !== id);
    db.brandBanners = db.brandBanners.filter((b) => b.brand !== id);

    appendAuditLog(db, {
      ...actor,
      module: 'brands',
      action: 'Suppression marque',
      target: removed.name,
      details: `Univers /marques/${removed.id} supprimé${force && linkedProducts.length ? ` (+ ${linkedProducts.length} produit(s))` : ''}.`,
    });

    return { deleted: true as const, brands: sortBrands(db.brands) };
  });

  if ('error' in outcome) {
    return NextResponse.json(
      { error: outcome.error, productCount: outcome.productCount },
      { status: outcome.status }
    );
  }

  return NextResponse.json(outcome);
}
