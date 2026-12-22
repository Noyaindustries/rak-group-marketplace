'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckSquare,
  Cloud,
  Download,
  Edit3,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ProductArt } from '@/components/ProductArt';
import { useMarketplace } from '@/components/MarketplaceContext';
import { BRANDS } from '@/data/seed';
import { downloadCsv, parseCatalogCsv, toCsv } from '@/lib/admin-helpers';
import { getBrandOrFallback, sortBrands } from '@/lib/brands';
import { formatFcfa, priceFrom } from '@/lib/pricing';
import type { Brand, BrandId, Category, Product, ProductShape, ProductVariant } from '@/lib/types';
import type { UploadedImageAsset, UploadTarget } from '@/lib/storage';
import type { AdminContextProps } from './AdminShell';

const STUDIO_IMAGES = [
  '/images/products/e1.png',
  '/images/products/e2.png',
  '/images/products/e3.png',
  '/images/products/e4.png',
  '/images/products/e5.png',
  '/images/products/e6.png',
  '/images/products/e7.png',
  '/images/products/h1.png',
  '/images/products/h2.png',
  '/images/products/h3.png',
  '/images/products/h4.png',
  '/images/products/h5.png',
  '/images/products/h6.png',
  '/images/products/s1.png',
  '/images/products/s2.png',
  '/images/products/s3.png',
  '/images/products/s4.png',
  '/images/products/s5.png',
  '/images/products/s6.png',
  '/images/products/p1.svg',
  '/images/products/p2.svg',
  '/images/products/p3.svg',
  '/images/products/p4.svg',
];

const SHAPES_BY_BRAND: Record<string, ProductShape[]> = {
  essence: ['bottle', 'mist', 'oil', 'box', 'minis'],
  hair: ['wig', 'bob', 'weave', 'closure', 'serum', 'box'],
  sandale: ['sandal', 'mule', 'heel', 'sneaker'],
  epices: ['jar', 'pouch', 'box'],
};

interface ProductDraft {
  id?: string;
  brand: BrandId;
  cat: string;
  name: string;
  sub: string;
  shape: ProductShape;
  c: string;
  image: string;
  badge: string;
  old: string;
  stock: number;
  lowStockThreshold: number;
  sku: string;
  desc: string;
  preorder: boolean;
  preorderDate: string;
  active: boolean;
  seoTitle: string;
  seoDescription: string;
  seoSlug: string;
  // Essence
  family: string;
  conc: string;
  tenue: string;
  sillage: string;
  notesTop: string;
  notesHeart: string;
  notesBase: string;
  variants: ProductVariant[];
  // Hair
  texture: string;
  hairType: string;
  lace: string;
  color: string;
  lengthsText: string;
  opt2Label: string;
  opt2ValuesText: string;
  basePrice: number;
  li: number;
  di: number;
  // Sandale
  price: number;
  sizes: number[];
  out: number[];
  material: string;
  sole: string;
  heel: string;
  fit: string;
  colors: string;
  isLimited: boolean;
  limitedTotal: number;
  limitedLeft: number;
  limitedNo: string;
  // Epices
  origin: string;
  bioCert: string;
  intensity: string;
  usage: string;
}

function createDraftFromProduct(p: Product): ProductDraft {
  return {
    id: p.id,
    brand: p.brand,
    cat: p.cat,
    name: p.name,
    sub: p.sub,
    shape: p.shape,
    c: p.c,
    image: p.image || STUDIO_IMAGES[0],
    badge: p.badge ?? '',
    old: p.old ? String(p.old) : '',
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold ?? 15,
    sku: p.sku ?? '',
    desc: p.desc,
    preorder: Boolean(p.preorder),
    preorderDate: p.preorderDate ?? '',
    active: p.active ?? true,
    seoTitle: p.seo?.title ?? `${p.name} · ${getBrandOrFallback(p.brand).name}`,
    seoDescription: p.seo?.description ?? p.desc.slice(0, 155),
    seoSlug: p.seo?.slug ?? p.id,
    family: p.family ?? 'Orientale',
    conc: p.conc ?? 'Eau de parfum',
    tenue: p.tenue ?? '6 à 8 h',
    sillage: p.sillage ?? 'Modéré',
    notesTop: p.notes?.top ?? '',
    notesHeart: p.notes?.heart ?? '',
    notesBase: p.notes?.base ?? '',
    variants: p.variants?.length ? p.variants.map((v) => ({ ...v })) : [{ l: '50 ml', p: 32000 }],
    texture: p.texture ?? 'Body wave',
    hairType: p.hairType ?? '100 % cheveux humains (Remy)',
    lace: p.lace ?? 'Lace frontale HD 13×4',
    color: p.color ?? 'Noir naturel (1B)',
    lengthsText: p.lengths?.join(', ') ?? '16, 20, 24',
    opt2Label: p.opt2?.label ?? 'Densité',
    opt2ValuesText: p.opt2?.values.join(', ') ?? '150 %, 180 %',
    basePrice: p.base ?? 95000,
    li: p.li ?? 15000,
    di: p.di ?? 12000,
    price: p.price ?? 39000,
    sizes: p.sizes ?? [36, 37, 38, 39, 40, 41, 42],
    out: p.out ?? [],
    material: p.material ?? 'Cuir de vachette tressé',
    sole: p.sole ?? 'Cuir et gomme',
    heel: p.heel ?? '2 cm',
    fit: p.fit ?? 'Chausse normalement',
    colors: p.colors ?? 'Camel, noir',
    isLimited: Boolean(p.limited),
    limitedTotal: p.limited?.total ?? 150,
    limitedLeft: p.limited?.left ?? p.stock,
    limitedNo: p.limited?.no ?? '001',
    origin: p.origin ?? "Côte d'Ivoire",
    bioCert: p.bioCert ?? '100 % Agriculture Biologique',
    intensity: p.intensity ?? 'Aromatique & équilibrée',
    usage: p.usage ?? 'Cuisine quotidienne, grillades et marinades',
  };
}

function createEmptyDraft(brand: BrandId, brandsList?: Brand[]): ProductDraft {
  const brandMeta = getBrandOrFallback(brand, brandsList);
  return {
    brand,
    cat: brandMeta.cats[0] || 'Nouveautés',
    name: '',
    sub: '',
    shape: (SHAPES_BY_BRAND[brand] ?? ['box'])[0],
    c: brandMeta.color,
    image:
      brand === 'essence'
        ? '/images/products/e1.png'
        : brand === 'hair'
          ? '/images/products/h1.png'
          : brand === 'epices'
            ? '/images/products/p1.svg'
            : brand === 'sandale'
              ? '/images/products/s1.png'
              : brandMeta.cover || '/images/products/e1.png',
    badge: 'Nouveau',
    old: '',
    stock: 25,
    lowStockThreshold: 15,
    sku: '',
    desc: '',
    preorder: false,
    preorderDate: '',
    active: true,
    seoTitle: '',
    seoDescription: '',
    seoSlug: '',
    family: 'Orientale',
    conc: 'Eau de parfum',
    tenue: '8 h et plus',
    sillage: 'Intense',
    notesTop: 'Bergamote, safran',
    notesHeart: 'Rose, jasmin',
    notesBase: 'Ambre, vanille',
    variants: [
      { l: '30 ml', p: 24000 },
      { l: '50 ml', p: 34000 },
    ],
    texture: 'Body wave',
    hairType: '100 % cheveux humains (Remy)',
    lace: 'Lace frontale HD 13×4',
    color: 'Noir naturel (1B)',
    lengthsText: '16, 20, 24',
    opt2Label: 'Densité',
    opt2ValuesText: '150 %, 180 %, 250 %',
    basePrice: 110000,
    li: 18000,
    di: 14000,
    price: 39000,
    sizes: [36, 37, 38, 39, 40, 41, 42],
    out: [],
    material: 'Cuir tressé',
    sole: 'Cuir et gomme antidérapante',
    heel: '2 cm',
    fit: 'Chausse normalement',
    colors: 'Camel, noir',
    isLimited: false,
    limitedTotal: 150,
    limitedLeft: 25,
    limitedNo: '001',
    origin: "Afrique de l'Ouest",
    bioCert: '100 % Agriculture Biologique',
    intensity: 'Aromatique & équilibrée',
    usage: 'Plats mijotés, marinades et grillades',
  };
}

export function CatalogModule({
  db,
  brandScope,
  isBrandLocked,
  adminFetch,
  refreshDb,
  focusTarget,
  clearFocusTarget,
  notify,
}: AdminContextProps) {
  const router = useRouter();
  const { syncProducts } = useMarketplace();
  const [localBrand, setLocalBrand] = useState<BrandId | 'all'>('all');
  const [pimTab, setPimTab] = useState<'products' | 'categories'>('products');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [catDraft, setCatDraft] = useState<Partial<Category> & { id?: string } | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

  // Upload & Media library (Vercel Blob + Local)
  const [blobConfigured, setBlobConfigured] = useState(false);
  const [uploadedAssets, setUploadedAssets] = useState<UploadedImageAsset[]>([]);
  const [uploadTarget, setUploadTarget] = useState<UploadTarget>('auto');
  const [uploading, setUploading] = useState(false);

  const effectiveBrand = isBrandLocked ? (brandScope as BrandId) : localBrand;

  useEffect(() => {
    fetch('/api/upload')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { blobConfigured?: boolean; items?: UploadedImageAsset[] } | null) => {
        if (data) {
          setBlobConfigured(Boolean(data.blobConfigured));
          setUploadedAssets(Array.isArray(data.items) ? data.items : []);
        }
      })
      .catch(() => undefined);
  }, []);

  async function handleImageFileUpload(
    file: File,
    folder: 'products' | 'categories',
    onSuccess: (url: string) => void
  ) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder);
      fd.append('target', uploadTarget);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = (await res.json()) as {
        asset?: UploadedImageAsset;
        blobConfigured?: boolean;
        error?: string;
      };
      if (!res.ok || !data.asset) {
        notify(data.error || "Échec du téléchargement de l'image.");
        return;
      }
      setBlobConfigured(Boolean(data.blobConfigured));
      setUploadedAssets((prev) => [data.asset!, ...prev]);
      onSuccess(data.asset.url);
      notify(
        data.asset.provider === 'vercel-blob'
          ? 'Image envoyée sur Vercel Blob.'
          : 'Image enregistrée en local.'
      );
    } catch {
      notify("Erreur réseau lors de l'envoi de l'image.");
    } finally {
      setUploading(false);
    }
  }

  const sortedBrands = useMemo(() => sortBrands(db.brands), [db.brands]);

  function brandCategoriesFor(brand: BrandId, currentCat?: string): string[] {
    const dynamic = db.categories
      .filter((c) => c.brand === brand && c.active)
      .sort((a, b) => a.order - b.order)
      .map((c) => c.name);
    const baseCats = getBrandOrFallback(brand, sortedBrands).cats;
    const merged = Array.from(new Set([...dynamic, ...baseCats, ...(currentCat ? [currentCat] : [])]));
    return merged.length ? merged : ['Nouveautés'];
  }

  const visibleCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.categories]
      .filter((c) => {
        if (brandScope !== 'all' && c.brand !== brandScope) return false;
        if (effectiveBrand !== 'all' && c.brand !== effectiveBrand) return false;
        if (q && !`${c.name} ${c.slug} ${c.description}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr'));
  }, [db.categories, brandScope, effectiveBrand, search]);

  async function saveCategoryDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!catDraft || !catDraft.name?.trim()) return;
    const method = catDraft.id ? 'PUT' : 'POST';
    const res = await adminFetch('/api/categories', {
      method,
      body: JSON.stringify(catDraft),
    });
    if (res.ok) {
      await refreshDb();
      await syncProducts();
      router.refresh();
      notify(catDraft.id ? `Catégorie « ${catDraft.name} » mise à jour.` : `Catégorie « ${catDraft.name} » créée.`);
      setCatDraft(null);
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      notify(err.error || 'Erreur lors de la sauvegarde de la catégorie.');
    }
  }

  async function deleteCategory(id: string, name: string) {
    const res = await adminFetch(`/api/categories?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await refreshDb();
      await syncProducts();
      router.refresh();
      notify(`Catégorie « ${name} » supprimée.`);
    }
  }

  useEffect(() => {
    if (focusTarget) {
      const p = db.products.find((prod) => prod.id === focusTarget);
      if (p) setDraft(createDraftFromProduct(p));
      clearFocusTarget();
    }
  }, [focusTarget, db.products, clearFocusTarget]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const defThresh = db.storeSettings.defaultLowStockThreshold;
    return db.products.filter((p) => {
      if (brandScope !== 'all' && p.brand !== brandScope) return false;
      if (effectiveBrand !== 'all' && p.brand !== effectiveBrand) return false;
      if (catFilter !== 'all' && p.cat !== catFilter) return false;
      const thresh = p.lowStockThreshold ?? defThresh;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (stockFilter === 'low' && (p.stock === 0 || p.stock > thresh)) return false;
      if (q) {
        const hay = `${p.name} ${p.cat} ${p.sub} ${p.sku ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.products, db.storeSettings.defaultLowStockThreshold, brandScope, effectiveBrand, catFilter, stockFilter, search]);

  const csvPreview = useMemo(
    () => (csvText.trim() ? parseCatalogCsv(csvText, sortedBrands) : null),
    [csvText, sortedBrands]
  );

  function exportCatalogCsv() {
    const headers = ['id', 'marque', 'categorie', 'nom', 'sous_titre', 'prix_des', 'stock', 'badge', 'sku'];
    const rows = filteredProducts.map((p) => [
      p.id,
      p.brand,
      p.cat,
      p.name,
      p.sub,
      priceFrom(p),
      p.stock,
      p.badge ?? '',
      p.sku ?? '',
    ]);
    downloadCsv('rak-group-catalogue.csv', toCsv(headers, rows));
    notify('Catalogue exporté en CSV.');
  }

  function downloadCsvTemplate() {
    const template = toCsv(
      ['marque', 'categorie', 'nom', 'sous_titre', 'prix', 'stock', 'badge', 'description'],
      [
        ['essence', 'Parfums', 'Nectar d’Oud', 'Eau de parfum 50 ml', 38000, 30, 'Nouveau', 'Parfum boisé ambré.'],
        ['hair', 'Perruques', 'Lace Deep Curly', 'Perruque 100 % Remy', 130000, 12, 'Best-seller', 'Boucles définies lace HD.'],
        ['sandale', 'Sandales', 'Sandale Abidjan', 'Cuir souple doré', 41000, 25, '', 'Confection artisanale.'],
      ]
    );
    downloadCsv('modele-import-rak-group.csv', template);
  }

  async function saveDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;

    const payload: Partial<Product> & { price?: number } = {
      brand: draft.brand,
      cat: draft.cat,
      name: draft.name,
      sub: draft.sub || draft.cat,
      shape: draft.shape,
      c: draft.c,
      image: draft.image,
      badge: draft.badge.trim() || undefined,
      old: draft.old ? Number(draft.old) : undefined,
      stock: Math.max(0, Number(draft.stock)),
      lowStockThreshold: Number(draft.lowStockThreshold),
      sku: draft.sku || undefined,
      desc: draft.desc,
      preorder: draft.preorder,
      preorderDate: draft.preorder ? draft.preorderDate : undefined,
      active: draft.active,
      seo: {
        title: draft.seoTitle || draft.name,
        description: draft.seoDescription || draft.desc.slice(0, 155),
        slug: draft.seoSlug || draft.name.toLowerCase().replace(/\s+/g, '-'),
      },
    };

    if (draft.brand === 'essence') {
      payload.family = draft.family;
      payload.conc = draft.conc;
      payload.tenue = draft.tenue;
      payload.sillage = draft.sillage;
      payload.notes = {
        top: draft.notesTop,
        heart: draft.notesHeart,
        base: draft.notesBase,
      };
      payload.variants = draft.variants.filter((v) => v.l.trim() && v.p > 0);
    } else if (draft.brand === 'hair') {
      payload.texture = draft.texture;
      payload.hairType = draft.hairType;
      payload.lace = draft.lace;
      payload.color = draft.color;
      payload.lengths = draft.lengthsText
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      payload.opt2 = {
        label: draft.opt2Label || 'Densité',
        values: draft.opt2ValuesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      payload.base = Number(draft.basePrice);
      payload.li = Number(draft.li);
      payload.di = Number(draft.di);
    } else if (draft.brand === 'epices') {
      payload.origin = draft.origin;
      payload.bioCert = draft.bioCert;
      payload.intensity = draft.intensity;
      payload.usage = draft.usage;
      payload.variants = draft.variants.filter((v) => v.l.trim() && v.p > 0);
    } else if (draft.brand === 'sandale') {
      payload.price = Number(draft.price);
      payload.sizes = draft.sizes;
      payload.out = draft.out;
      payload.material = draft.material;
      payload.sole = draft.sole;
      payload.heel = draft.heel;
      payload.fit = draft.fit;
      payload.colors = draft.colors;
      payload.limited = draft.isLimited
        ? {
            total: Number(draft.limitedTotal),
            left: Math.min(Number(draft.limitedTotal), Number(draft.limitedLeft)),
            no: draft.limitedNo || '001',
          }
        : undefined;
    } else {
      const validVars = draft.variants.filter((v) => v.l.trim() && v.p > 0);
      if (validVars.length > 1) {
        payload.variants = validVars;
      } else {
        payload.price = Number(draft.price || validVars[0]?.p || 25000);
      }
      if (draft.material) payload.material = draft.material;
      if (draft.colors) payload.colors = draft.colors;
    }

    const res = draft.id
      ? await adminFetch(`/api/products/${draft.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await adminFetch('/api/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

    if (res.ok) {
      await refreshDb();
      await syncProducts();
      router.refresh();
      notify(draft.id ? `Produit « ${draft.name} » mis à jour.` : `Produit « ${draft.name} » créé.`);
      setDraft(null);
    } else {
      notify('Erreur lors de l’enregistrement du produit.');
    }
  }

  async function deleteProduct(id: string, name: string) {
    const res = await adminFetch(`/api/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      await refreshDb();
      await syncProducts();
      router.refresh();
      notify(`Produit « ${name} » supprimé.`);
    }
  }

  async function bulkRestock() {
    if (!selectedIds.length) return;
    const res = await adminFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        action: 'bulk_restock',
        productIds: selectedIds,
        delta: 10,
        reason: 'Réassort groupé depuis Catalogue PIM',
      }),
    });
    if (res.ok) {
      setSelectedIds([]);
      await refreshDb();
      await syncProducts();
      router.refresh();
      notify('+10 unités ajoutées à la sélection.');
    }
  }

  async function runCsvImport() {
    if (!csvPreview || csvPreview.valid.length === 0) return;
    const items = isBrandLocked
      ? csvPreview.valid.filter((p) => p.brand === brandScope)
      : csvPreview.valid;
    if (items.length === 0) {
      notify('Aucune ligne autorisée pour votre marque.');
      return;
    }
    const res = await adminFetch('/api/products/import', {
      method: 'POST',
      body: JSON.stringify({ products: items }),
    });
    if (res.ok) {
      const data = await res.json();
      await refreshDb();
      await syncProducts();
      router.refresh();
      setCsvModalOpen(false);
      setCsvText('');
      notify(`${data.importedCount} produit(s) importé(s) avec succès.`);
    }
  }

  const parsedLengths = draft
    ? draft.lengthsText
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
    : [];
  const parsedOpt2 = draft
    ? draft.opt2ValuesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <>
      <div className="bo-pim-tabs" role="tablist" aria-label="Sous-sections Catalogue">
        <button
          type="button"
          role="tab"
          aria-selected={pimTab === 'products'}
          className={`bo-chip${pimTab === 'products' ? ' active' : ''}`}
          onClick={() => setPimTab('products')}
        >
          <Layers size={14} /> Produits ({db.products.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pimTab === 'categories'}
          className={`bo-chip${pimTab === 'categories' ? ' active' : ''}`}
          onClick={() => setPimTab('categories')}
        >
          <FolderOpen size={14} /> Catégories ({db.categories.length})
        </button>
        <span
          className="bo-pill"
          style={{
            marginLeft: 'auto',
            background: blobConfigured ? '#e2efea' : '#f3ece3',
            color: blobConfigured ? '#1f5a4d' : 'var(--ink2)',
          }}
        >
          {blobConfigured ? <Cloud size={12} /> : <HardDrive size={12} />}
          {blobConfigured ? 'Vercel Blob actif' : 'Médias locaux (public/uploads)'}
        </span>
      </div>

      {pimTab === 'categories' ? (
        <>
          <div className="bo-toolbar">
            <div className="bo-toolbar-group">
              {!isBrandLocked && (
                <>
                  <button
                    type="button"
                    className={`bo-chip ${effectiveBrand === 'all' ? 'active' : ''}`}
                    onClick={() => setLocalBrand('all')}
                  >
                    Toutes ({db.categories.length})
                  </button>
                  {sortedBrands.map((brand) => (
                    <button
                      key={brand.id}
                      type="button"
                      className={`bo-chip ${effectiveBrand === brand.id ? 'active' : ''}`}
                      onClick={() => setLocalBrand(brand.id)}
                    >
                      {brand.name}
                    </button>
                  ))}
                </>
              )}
            </div>
            <div className="bo-toolbar-group">
              <div className="bo-search-box">
                <Search size={14} color="#7A6F66" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher une catégorie…"
                />
              </div>
              <button
                type="button"
                className="bo-btn bo-btn-primary bo-btn-sm"
                onClick={() =>
                  setCatDraft({
                    brand: effectiveBrand === 'all' ? 'essence' : effectiveBrand,
                    name: '',
                    description: '',
                    image: '/images/products/e1.png',
                    active: true,
                    featured: false,
                    order: db.categories.length + 1,
                  })
                }
              >
                <Plus size={14} /> Nouvelle catégorie
              </button>
            </div>
          </div>

          <div className="bo-cat-grid">
            {visibleCategories.map((cat) => {
              const b = getBrandOrFallback(cat.brand, sortedBrands);
              const count = db.products.filter(
                (p) => p.brand === cat.brand && p.cat === cat.name
              ).length;
              return (
                <div key={cat.id} className="bo-cat-card">
                  <div className="bo-cat-media">
                    <img src={cat.image} alt={cat.name} />
                    <span className="bo-pill" style={{ background: b.soft, color: b.color }}>
                      {b.name}
                    </span>
                  </div>
                  <div className="bo-cat-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                      <b>{cat.name}</b>
                      <span className={`bo-pill ${cat.active ? 'ok' : 'warn'}`}>
                        {cat.active ? 'Actif' : 'Masqué'}
                      </span>
                    </div>
                    <p className="muted" style={{ fontSize: 12.5 }}>
                      {cat.description}
                    </p>
                    <div className="bo-cat-foot">
                      <small className="muted">
                        {count} produit{count > 1 ? 's' : ''} · /{cat.slug}
                      </small>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="bo-btn bo-btn-sm"
                          onClick={() => setCatDraft({ ...cat })}
                        >
                          <Edit3 size={13} /> Éditer
                        </button>
                        <button
                          type="button"
                          className="bo-btn bo-btn-danger bo-btn-sm"
                          onClick={() => deleteCategory(cat.id, cat.name)}
                          aria-label={`Supprimer ${cat.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="bo-toolbar">
        <div className="bo-toolbar-group">
          {!isBrandLocked && (
            <>
              <button
                type="button"
                className={`bo-chip ${effectiveBrand === 'all' ? 'active' : ''}`}
                onClick={() => {
                  setLocalBrand('all');
                  setCatFilter('all');
                }}
              >
                Toutes ({db.products.length})
              </button>
              {sortedBrands.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  className={`bo-chip ${effectiveBrand === brand.id ? 'active' : ''}`}
                  onClick={() => {
                    setLocalBrand(brand.id);
                    setCatFilter('all');
                  }}
                >
                  {brand.name}
                </button>
              ))}
            </>
          )}
          <select
            className="bo-select"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as 'all' | 'low' | 'out')}
          >
            <option value="all">Tous les stocks</option>
            <option value="low">Stock faible</option>
            <option value="out">Rupture</option>
          </select>
        </div>

        <div className="bo-toolbar-group">
          <div className="bo-search-box">
            <Search size={14} color="#7A6F66" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, SKU, catégorie…"
            />
          </div>
          <button type="button" className="bo-btn bo-btn-sm" onClick={exportCatalogCsv}>
            <Download size={14} /> Export CSV
          </button>
          <button type="button" className="bo-btn bo-btn-sm" onClick={() => setCsvModalOpen(true)}>
            <Upload size={14} /> Import CSV
          </button>
          <button
            type="button"
            className="bo-btn bo-btn-primary bo-btn-sm"
            onClick={() =>
              setDraft(
                createEmptyDraft(
                  effectiveBrand === 'all' ? sortedBrands[0]?.id ?? 'essence' : effectiveBrand,
                  sortedBrands
                )
              )
            }
          >
            <Plus size={14} /> Nouveau produit
          </button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div
          className="bo-toolbar"
          style={{ background: '#1B1613', color: '#fff', borderColor: '#1B1613' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <CheckSquare size={16} color="#C9A56A" />
            <b>{selectedIds.length}</b> produit(s) sélectionné(s)
          </span>
          <div className="bo-toolbar-group">
            <button type="button" className="bo-btn bo-btn-gold bo-btn-sm" onClick={bulkRestock}>
              +10 stock groupé
            </button>
            <button
              type="button"
              className="bo-btn bo-btn-sm"
              style={{ color: '#1B1613' }}
              onClick={() => setSelectedIds([])}
            >
              Désélectionner
            </button>
          </div>
        </div>
      )}

      <div className="bo-table-wrap">
        <table className="bo-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input
                  type="checkbox"
                  checked={
                    filteredProducts.length > 0 &&
                    filteredProducts.every((p) => selectedIds.includes(p.id))
                  }
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? filteredProducts.map((p) => p.id) : [])
                  }
                />
              </th>
              <th>Produit</th>
              <th>Univers</th>
              <th>Attributs métier</th>
              <th>Prix dès</th>
              <th>Stock</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((p) => {
              const thresh = p.lowStockThreshold ?? db.storeSettings.defaultLowStockThreshold;
              return (
                <tr key={p.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                        )
                      }
                    />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                      <div className="bo-prod-thumb">
                        <ProductArt product={p} />
                      </div>
                      <div>
                        <b>{p.name}</b>
                        {p.badge && (
                          <span className="bo-pill" style={{ marginLeft: 6 }}>
                            {p.badge}
                          </span>
                        )}
                        <div className="muted" style={{ fontSize: 12 }}>
                          {p.cat} · {p.sub}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      className="bo-pill"
                      style={{
                        background: getBrandOrFallback(p.brand, sortedBrands).soft,
                        color: getBrandOrFallback(p.brand, sortedBrands).color,
                      }}
                    >
                      {getBrandOrFallback(p.brand, sortedBrands).name}
                    </span>
                  </td>
                  <td style={{ fontSize: 12.5 }}>
                    {p.brand === 'essence' && (
                      <span>
                        {p.family} · {p.variants?.length ?? 1} format(s)
                      </span>
                    )}
                    {p.brand === 'hair' && (
                      <span>
                        {p.texture} · {p.lengths ? `${p.lengths.join('" / ')}"` : 'Soin'}
                      </span>
                    )}
                    {p.brand === 'sandale' && (
                      <span>
                        {p.material} · {p.limited ? `Série ${p.limited.total} paires` : 'Standard'}
                      </span>
                    )}
                  </td>
                  <td>
                    <b>{formatFcfa(priceFrom(p))}</b>
                  </td>
                  <td>
                    <span
                      className={`bo-pill ${
                        p.stock === 0 ? 'bad' : p.stock <= thresh ? 'warn' : 'ok'
                      }`}
                    >
                      {p.stock} u.
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="bo-btn bo-btn-sm"
                        onClick={() => setDraft(createDraftFromProduct(p))}
                      >
                        <Edit3 size={13} /> Éditer
                      </button>
                      <button
                        type="button"
                        className="bo-btn bo-btn-danger bo-btn-sm"
                        onClick={() => deleteProduct(p.id, p.name)}
                        aria-label={`Supprimer ${p.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Product PIM Drawer */}
      {draft && (
        <div className="bo-drawer-backdrop" onClick={() => setDraft(null)}>
          <form className="bo-drawer" onClick={(e) => e.stopPropagation()} onSubmit={saveDraft}>
            <div className="bo-drawer-head">
              <div>
                <div className="eyebrow">
                  Fiche produit {getBrandOrFallback(draft.brand, sortedBrands).name}
                </div>
                <h2 style={{ fontSize: 26 }}>
                  {draft.id ? `Modifier : ${draft.name}` : 'Nouvelle création catalogue'}
                </h2>
              </div>
              <button
                type="button"
                className="bo-icon-btn"
                onClick={() => setDraft(null)}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bo-drawer-body">
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  Informations générales
                </div>
                <div className="bo-form-grid">
                  <div className="bo-field">
                    <label>Marque</label>
                    <select
                      value={draft.brand}
                      disabled={isBrandLocked || Boolean(draft.id)}
                      onChange={(e) => {
                        const b = e.target.value as BrandId;
                        const bMeta = getBrandOrFallback(b, sortedBrands);
                        setDraft({
                          ...draft,
                          brand: b,
                          cat: bMeta.cats[0] || 'Nouveautés',
                          shape: (SHAPES_BY_BRAND[b] ?? ['box'])[0],
                          c: bMeta.color,
                          image:
                            b === 'essence'
                              ? '/images/products/e1.png'
                              : b === 'hair'
                                ? '/images/products/h1.png'
                                : b === 'epices'
                                  ? '/images/products/p1.svg'
                                  : b === 'sandale'
                                    ? '/images/products/s1.png'
                                    : bMeta.cover || '/images/products/e1.png',
                          variants:
                            b === 'epices'
                              ? [
                                  { l: '80 g · Pot verre', p: 4500 },
                                  { l: '150 g · Pot verre', p: 7500 },
                                ]
                              : draft.variants,
                        });
                      }}
                    >
                      {sortedBrands.map((brand) => (
                        <option key={brand.id} value={brand.id}>
                          {brand.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="bo-field">
                    <label>Catégorie</label>
                    <select
                      value={draft.cat}
                      onChange={(e) => setDraft({ ...draft, cat: e.target.value })}
                    >
                      {brandCategoriesFor(draft.brand, draft.cat).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="bo-field">
                    <label>Nom du produit</label>
                    <input
                      required
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    />
                  </div>
                  <div className="bo-field">
                    <label>Sous-titre</label>
                    <input
                      value={draft.sub}
                      onChange={(e) => setDraft({ ...draft, sub: e.target.value })}
                      placeholder="ex. Eau de parfum"
                    />
                  </div>
                  <div className="bo-field full">
                    <label>Image produit (Upload local / Vercel Blob ou Studio)</label>
                    <div className="bo-upload-box">
                      <img src={draft.image} alt={draft.name || 'Aperçu'} className="bo-upload-preview" />
                      <div className="bo-upload-controls">
                        <div className="bo-upload-row">
                          <label className="bo-btn bo-btn-primary bo-btn-sm" style={{ cursor: 'pointer' }}>
                            <Upload size={13} />{' '}
                            {uploading ? 'Téléchargement…' : 'Télécharger une image'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                              style={{ display: 'none' }}
                              disabled={uploading}
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) {
                                  await handleImageFileUpload(f, 'products', (url) =>
                                    setDraft((cur) => (cur ? { ...cur, image: url } : cur))
                                  );
                                }
                              }}
                            />
                          </label>
                          <select
                            className="bo-select"
                            value={uploadTarget}
                            onChange={(e) => setUploadTarget(e.target.value as UploadTarget)}
                            aria-label="Destination du stockage"
                          >
                            <option value="auto">
                              {blobConfigured ? 'Auto (Vercel Blob)' : 'Auto (Local)'}
                            </option>
                            <option value="local">Local uniquement</option>
                            {blobConfigured && <option value="blob">Vercel Blob</option>}
                          </select>
                        </div>
                        <div className="bo-upload-row">
                          <select
                            value={draft.image}
                            onChange={(e) => setDraft({ ...draft, image: e.target.value })}
                            aria-label="Choisir une image enregistrée"
                          >
                            {uploadedAssets.map((a) => (
                              <option key={a.url} value={a.url}>
                                [{a.provider === 'vercel-blob' ? 'Blob' : 'Local'}] {a.filename}
                              </option>
                            ))}
                            {STUDIO_IMAGES.map((img) => (
                              <option key={img} value={img}>
                                Studio · {img.replace('/images/products/', '')}
                              </option>
                            ))}
                            {!STUDIO_IMAGES.includes(draft.image) &&
                              !uploadedAssets.some((a) => a.url === draft.image) && (
                                <option value={draft.image}>{draft.image}</option>
                              )}
                          </select>
                        </div>
                        <small className="muted" style={{ fontSize: 11.5 }}>
                          Tous formats acceptés (carré, portrait ou paysage) — l&apos;image entière
                          s&apos;affiche sans recadrage.
                        </small>
                      </div>
                    </div>
                  </div>
                  <div className="bo-field">
                    <label>Badge</label>
                    <input
                      value={draft.badge}
                      onChange={(e) => setDraft({ ...draft, badge: e.target.value })}
                      placeholder="Best-seller, Nouveau, Série limitée…"
                    />
                  </div>
                  <div className="bo-field">
                    <label>Stock</label>
                    <input
                      type="number"
                      min={0}
                      value={draft.stock}
                      onChange={(e) => setDraft({ ...draft, stock: Number(e.target.value) })}
                    />
                  </div>
                  <div className="bo-field">
                    <label>Seuil d&apos;alerte stock</label>
                    <input
                      type="number"
                      min={0}
                      value={draft.lowStockThreshold}
                      onChange={(e) =>
                        setDraft({ ...draft, lowStockThreshold: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="bo-field">
                    <label>SKU / Référence</label>
                    <input
                      value={draft.sku}
                      onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                      placeholder="RG-ESS-101"
                    />
                  </div>
                  <div className="bo-field">
                    <label>Ancien prix barré (FCFA)</label>
                    <input
                      type="number"
                      value={draft.old}
                      onChange={(e) => setDraft({ ...draft, old: e.target.value })}
                    />
                  </div>
                  <div className="bo-field full">
                    <label>Description éditoriale</label>
                    <textarea
                      rows={3}
                      value={draft.desc}
                      onChange={(e) => setDraft({ ...draft, desc: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Brand-specific mandatory attributes */}
              {draft.brand === 'essence' && (
                <div className="bo-card" style={{ padding: 16, borderLeft: `4px solid ${BRANDS.essence.color}` }}>
                  <div className="eyebrow" style={{ color: BRANDS.essence.color, marginBottom: 10 }}>
                    Pyramide &amp; Contenances
                  </div>
                  <div className="bo-form-grid">
                    <div className="bo-field">
                      <label>Famille olfactive</label>
                      <input
                        value={draft.family}
                        onChange={(e) => setDraft({ ...draft, family: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Concentration</label>
                      <input
                        value={draft.conc}
                        onChange={(e) => setDraft({ ...draft, conc: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Tenue</label>
                      <input
                        value={draft.tenue}
                        onChange={(e) => setDraft({ ...draft, tenue: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Sillage</label>
                      <input
                        value={draft.sillage}
                        onChange={(e) => setDraft({ ...draft, sillage: e.target.value })}
                      />
                    </div>
                    <div className="bo-field full">
                      <label>Notes de tête</label>
                      <input
                        value={draft.notesTop}
                        onChange={(e) => setDraft({ ...draft, notesTop: e.target.value })}
                      />
                    </div>
                    <div className="bo-field full">
                      <label>Notes de cœur</label>
                      <input
                        value={draft.notesHeart}
                        onChange={(e) => setDraft({ ...draft, notesHeart: e.target.value })}
                      />
                    </div>
                    <div className="bo-field full">
                      <label>Notes de fond</label>
                      <input
                        value={draft.notesBase}
                        onChange={(e) => setDraft({ ...draft, notesBase: e.target.value })}
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <label style={{ fontSize: 11.5, fontWeight: 600 }}>Variantes contenance &amp; prix (FCFA)</label>
                      <button
                        type="button"
                        className="bo-btn bo-btn-sm"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            variants: [...draft.variants, { l: '100 ml', p: 48000 }],
                          })
                        }
                      >
                        + Variante
                      </button>
                    </div>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {draft.variants.map((v, idx) => (
                        <div key={idx} className="bo-variant-row">
                          <input
                            value={v.l}
                            placeholder="ex. 50 ml"
                            style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 8, padding: '7px 10px' }}
                            onChange={(e) => {
                              const next = [...draft.variants];
                              next[idx] = { ...next[idx], l: e.target.value };
                              setDraft({ ...draft, variants: next });
                            }}
                          />
                          <input
                            type="number"
                            value={v.p}
                            style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 8, padding: '7px 10px' }}
                            onChange={(e) => {
                              const next = [...draft.variants];
                              next[idx] = { ...next[idx], p: Number(e.target.value) };
                              setDraft({ ...draft, variants: next });
                            }}
                          />
                          <button
                            type="button"
                            className="bo-btn bo-btn-danger bo-btn-sm"
                            disabled={draft.variants.length <= 1}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                variants: draft.variants.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {draft.brand === 'hair' && (
                <div className="bo-card" style={{ padding: 16, borderLeft: `4px solid ${BRANDS.hair.color}` }}>
                  <div className="eyebrow" style={{ color: BRANDS.hair.color, marginBottom: 10 }}>
                    Longueur &amp; Densité
                  </div>
                  <div className="bo-form-grid">
                    <div className="bo-field">
                      <label>Texture</label>
                      <input
                        value={draft.texture}
                        onChange={(e) => setDraft({ ...draft, texture: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Type de cheveux</label>
                      <input
                        value={draft.hairType}
                        onChange={(e) => setDraft({ ...draft, hairType: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Type de lace</label>
                      <input
                        value={draft.lace}
                        onChange={(e) => setDraft({ ...draft, lace: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Couleur</label>
                      <input
                        value={draft.color}
                        onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Longueurs (pouces, séparées par virgule)</label>
                      <input
                        value={draft.lengthsText}
                        onChange={(e) => setDraft({ ...draft, lengthsText: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Valeurs {draft.opt2Label} (virgules)</label>
                      <input
                        value={draft.opt2ValuesText}
                        onChange={(e) => setDraft({ ...draft, opt2ValuesText: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Prix de base (FCFA)</label>
                      <input
                        type="number"
                        value={draft.basePrice}
                        onChange={(e) => setDraft({ ...draft, basePrice: Number(e.target.value) })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Incrément longueur / densité</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <input
                          type="number"
                          value={draft.li}
                          onChange={(e) => setDraft({ ...draft, li: Number(e.target.value) })}
                          title="Incrément par palier de longueur"
                        />
                        <input
                          type="number"
                          value={draft.di}
                          onChange={(e) => setDraft({ ...draft, di: Number(e.target.value) })}
                          title="Incrément par palier de densité"
                        />
                      </div>
                    </div>
                  </div>
                  {parsedLengths.length > 0 && parsedOpt2.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>
                        Aperçu matrice tarifaire Longueur × {draft.opt2Label} :
                      </div>
                      <table className="bo-table" style={{ fontSize: 12 }}>
                        <thead>
                          <tr>
                            <th>Longueur</th>
                            {parsedOpt2.map((v) => (
                              <th key={v}>{v}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {parsedLengths.map((len, liIdx) => (
                            <tr key={len}>
                              <td>
                                <b>{len}&quot;</b> ({Math.round(len * 2.54)} cm)
                              </td>
                              {parsedOpt2.map((v, diIdx) => (
                                <td key={v}>
                                  {formatFcfa(draft.basePrice + liIdx * draft.li + diIdx * draft.di)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {draft.brand === 'sandale' && (
                <div className="bo-card" style={{ padding: 16, borderLeft: `4px solid ${BRANDS.sandale.color}` }}>
                  <div className="eyebrow" style={{ color: BRANDS.sandale.color, marginBottom: 10 }}>
                    Pointures &amp; Série limitée
                  </div>
                  <div className="bo-form-grid">
                    <div className="bo-field">
                      <label>Prix (FCFA)</label>
                      <input
                        type="number"
                        value={draft.price}
                        onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Chaussant</label>
                      <input
                        value={draft.fit}
                        onChange={(e) => setDraft({ ...draft, fit: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Matière dessus</label>
                      <input
                        value={draft.material}
                        onChange={(e) => setDraft({ ...draft, material: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Semelle</label>
                      <input
                        value={draft.sole}
                        onChange={(e) => setDraft({ ...draft, sole: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Talon</label>
                      <input
                        value={draft.heel}
                        onChange={(e) => setDraft({ ...draft, heel: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Coloris</label>
                      <input
                        value={draft.colors}
                        onChange={(e) => setDraft({ ...draft, colors: e.target.value })}
                      />
                    </div>
                    <div className="bo-field full">
                      <label>Pointures épuisées (cliquer pour basculer)</label>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {draft.sizes.map((sz) => {
                          const isOut = draft.out.includes(sz);
                          return (
                            <button
                              key={sz}
                              type="button"
                              className={`bo-size-toggle ${isOut ? 'out' : ''}`}
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  out: isOut
                                    ? draft.out.filter((x) => x !== sz)
                                    : [...draft.out, sz],
                                })
                              }
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="bo-field full">
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                        <input
                          type="checkbox"
                          checked={draft.isLimited}
                          onChange={(e) => setDraft({ ...draft, isLimited: e.target.checked })}
                        />
                        Série limitée numérotée (max 2 paires / cliente)
                      </label>
                    </div>
                    {draft.isLimited && (
                      <>
                        <div className="bo-field">
                          <label>Édition totale (paires)</label>
                          <input
                            type="number"
                            value={draft.limitedTotal}
                            onChange={(e) =>
                              setDraft({ ...draft, limitedTotal: Number(e.target.value) })
                            }
                          />
                        </div>
                        <div className="bo-field">
                          <label>N° série en cours</label>
                          <input
                            value={draft.limitedNo}
                            onChange={(e) => setDraft({ ...draft, limitedNo: e.target.value })}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {draft.brand === 'epices' && (
                <div className="bo-card" style={{ padding: 16, borderLeft: `4px solid ${BRANDS.epices.color}` }}>
                  <div className="eyebrow" style={{ color: BRANDS.epices.color, marginBottom: 10 }}>
                    Origine Bio &amp; Conditionnements
                  </div>
                  <div className="bo-form-grid">
                    <div className="bo-field">
                      <label>Origine / Terroir</label>
                      <input
                        value={draft.origin}
                        onChange={(e) => setDraft({ ...draft, origin: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Certification</label>
                      <input
                        value={draft.bioCert}
                        onChange={(e) => setDraft({ ...draft, bioCert: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Intensité aromatique</label>
                      <input
                        value={draft.intensity}
                        onChange={(e) => setDraft({ ...draft, intensity: e.target.value })}
                      />
                    </div>
                    <div className="bo-field">
                      <label>Usage culinaire</label>
                      <input
                        value={draft.usage}
                        onChange={(e) => setDraft({ ...draft, usage: e.target.value })}
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <label style={{ fontSize: 11.5, fontWeight: 600 }}>Formats / Poids &amp; prix (FCFA)</label>
                      <button
                        type="button"
                        className="bo-btn bo-btn-sm"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            variants: [...draft.variants, { l: '250 g · Sachet bio', p: 11500 }],
                          })
                        }
                      >
                        + Format
                      </button>
                    </div>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {draft.variants.map((v, idx) => (
                        <div key={idx} className="bo-variant-row">
                          <input
                            value={v.l}
                            placeholder="ex. 80 g · Pot verre"
                            style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 8, padding: '7px 10px' }}
                            onChange={(e) => {
                              const next = [...draft.variants];
                              next[idx] = { ...next[idx], l: e.target.value };
                              setDraft({ ...draft, variants: next });
                            }}
                          />
                          <input
                            type="number"
                            value={v.p}
                            style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 8, padding: '7px 10px' }}
                            onChange={(e) => {
                              const next = [...draft.variants];
                              next[idx] = { ...next[idx], p: Number(e.target.value) };
                              setDraft({ ...draft, variants: next });
                            }}
                          />
                          <button
                            type="button"
                            className="bo-btn bo-btn-danger bo-btn-sm"
                            disabled={draft.variants.length <= 1}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                variants: draft.variants.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Custom Brand Pricing & Specs */}
              {draft.brand !== 'essence' &&
                draft.brand !== 'hair' &&
                draft.brand !== 'sandale' &&
                draft.brand !== 'epices' && (
                  <div
                    className="bo-card"
                    style={{
                      padding: 16,
                      borderLeft: `4px solid ${getBrandOrFallback(draft.brand, sortedBrands).color}`,
                    }}
                  >
                    <div
                      className="eyebrow"
                      style={{
                        color: getBrandOrFallback(draft.brand, sortedBrands).color,
                        marginBottom: 10,
                      }}
                    >
                      Tarification &amp; détails · {getBrandOrFallback(draft.brand, sortedBrands).name}
                    </div>
                    <div className="bo-form-grid">
                      <div className="bo-field">
                        <label>Prix de vente (FCFA)</label>
                        <input
                          type="number"
                          min={500}
                          step={500}
                          value={draft.price}
                          onChange={(e) =>
                            setDraft({ ...draft, price: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div className="bo-field">
                        <label>Matière / Composition</label>
                        <input
                          value={draft.material}
                          onChange={(e) => setDraft({ ...draft, material: e.target.value })}
                          placeholder="ex. Bio, Coton, Cuir, Or…"
                        />
                      </div>
                      <div className="bo-field full">
                        <label>Teintes / Variantes affichées</label>
                        <input
                          value={draft.colors}
                          onChange={(e) => setDraft({ ...draft, colors: e.target.value })}
                          placeholder="ex. Naturel, Doré, Noir"
                        />
                      </div>
                    </div>
                  </div>
                )}

              {/* SEO & Preorder */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  SEO &amp; Disponibilité
                </div>
                <div className="bo-form-grid">
                  <div className="bo-field">
                    <label>Méta-titre SEO</label>
                    <input
                      value={draft.seoTitle}
                      onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
                    />
                  </div>
                  <div className="bo-field">
                    <label>Slug URL</label>
                    <input
                      value={draft.seoSlug}
                      onChange={(e) => setDraft({ ...draft, seoSlug: e.target.value })}
                    />
                  </div>
                  <div className="bo-field full">
                    <label>Méta-description</label>
                    <input
                      value={draft.seoDescription}
                      onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })}
                    />
                  </div>
                  <div className="bo-field full">
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                      <input
                        type="checkbox"
                        checked={draft.preorder}
                        onChange={(e) => setDraft({ ...draft, preorder: e.target.checked })}
                      />
                      Ouvert à la précommande
                    </label>
                  </div>
                  {draft.preorder && (
                    <div className="bo-field full">
                      <label>Délai / date estimée d&apos;expédition</label>
                      <input
                        value={draft.preorderDate}
                        onChange={(e) => setDraft({ ...draft, preorderDate: e.target.value })}
                        placeholder="ex. Expédition dès le 20 décembre 2026"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="bo-drawer-foot">
              <button type="button" className="bo-btn" onClick={() => setDraft(null)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                {draft.id ? 'Enregistrer les modifications' : 'Publier au catalogue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV Import Modal */}
      {csvModalOpen && (
        <div className="bo-modal-backdrop" onClick={() => setCsvModalOpen(false)}>
          <div className="bo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">Import catalogue en masse</div>
                <h3>Importer des produits (CSV)</h3>
              </div>
              <button type="button" onClick={() => setCsvModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
              Colonnes attendues : <code>marque;categorie;nom;sous_titre;prix;stock;badge;description</code>.
            </p>
            <div style={{ display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
              <button type="button" className="bo-btn bo-btn-sm" onClick={downloadCsvTemplate}>
                <Download size={13} /> Télécharger modèle CSV
              </button>
              <label className="bo-btn bo-btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={13} /> Charger un fichier .csv
                <input
                  type="file"
                  accept=".csv,text/csv"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setCsvText(await file.text());
                  }}
                />
              </label>
            </div>

            <div className="bo-field">
              <label>Contenu CSV</label>
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="marque;categorie;nom;sous_titre;prix;stock;badge;description"
              />
            </div>

            {csvPreview && (
              <div style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', gap: 10, marginBottom: 8 }}>
                  <span className="bo-pill ok">{csvPreview.valid.length} ligne(s) valide(s)</span>
                  {csvPreview.errors.length > 0 && (
                    <span className="bo-pill bad">{csvPreview.errors.length} erreur(s)</span>
                  )}
                </div>
                {csvPreview.errors.map((err, idx) => (
                  <div key={idx} className="muted" style={{ fontSize: 12, color: '#b3261e' }}>
                    Ligne {err.line} : {err.message}
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setCsvModalOpen(false)}>
                Fermer
              </button>
              <button
                type="button"
                className="bo-btn bo-btn-primary"
                disabled={!csvPreview || csvPreview.valid.length === 0}
                onClick={runCsvImport}
              >
                Importer {csvPreview?.valid.length ?? 0} produit(s)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Closing products fragment */}
      </>
      )}

      {/* Category Create/Edit Drawer */}
      {catDraft && (
        <div className="bo-drawer-backdrop" onClick={() => setCatDraft(null)}>
          <form className="bo-drawer" onClick={(e) => e.stopPropagation()} onSubmit={saveCategoryDraft}>
            <div className="bo-drawer-head">
              <div>
                <div className="eyebrow">Taxonomie &amp; Catégories</div>
                <h2 style={{ fontSize: 24 }}>
                  {catDraft.id ? `Modifier : ${catDraft.name}` : 'Nouvelle catégorie'}
                </h2>
              </div>
              <button
                type="button"
                className="bo-icon-btn"
                onClick={() => setCatDraft(null)}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bo-drawer-body">
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="bo-form-grid">
                  <div className="bo-field">
                    <label>Marque</label>
                    <select
                      value={catDraft.brand ?? 'essence'}
                      onChange={(e) =>
                        setCatDraft({ ...catDraft, brand: e.target.value as BrandId })
                      }
                    >
                      {sortedBrands.map((brand) => (
                        <option key={brand.id} value={brand.id}>
                          {brand.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="bo-field">
                    <label>Nom de la catégorie</label>
                    <input
                      required
                      value={catDraft.name ?? ''}
                      onChange={(e) => setCatDraft({ ...catDraft, name: e.target.value })}
                      placeholder="ex. Élixirs rares"
                    />
                  </div>
                  <div className="bo-field">
                    <label>Ordre d&apos;affichage</label>
                    <input
                      type="number"
                      min={1}
                      value={catDraft.order ?? 1}
                      onChange={(e) => setCatDraft({ ...catDraft, order: Number(e.target.value) })}
                    />
                  </div>
                  <div className="bo-field" style={{ justifyContent: 'flex-end' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                      <input
                        type="checkbox"
                        checked={catDraft.active ?? true}
                        onChange={(e) => setCatDraft({ ...catDraft, active: e.target.checked })}
                      />
                      Catégorie active sur le site
                    </label>
                  </div>
                  <div className="bo-field full">
                    <label>Description</label>
                    <textarea
                      rows={3}
                      value={catDraft.description ?? ''}
                      onChange={(e) => setCatDraft({ ...catDraft, description: e.target.value })}
                    />
                  </div>
                  <div className="bo-field full">
                    <label>Visuel de la catégorie (Upload local / Vercel Blob)</label>
                    <div className="bo-upload-box">
                      <img
                        src={catDraft.image || '/images/products/e1.png'}
                        alt={catDraft.name || 'Catégorie'}
                        className="bo-upload-preview"
                      />
                      <div className="bo-upload-controls">
                        <div className="bo-upload-row">
                          <label className="bo-btn bo-btn-primary bo-btn-sm" style={{ cursor: 'pointer' }}>
                            <ImageIcon size={13} />{' '}
                            {uploading ? 'Envoi…' : 'Télécharger image'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                              style={{ display: 'none' }}
                              disabled={uploading}
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) {
                                  await handleImageFileUpload(f, 'categories', (url) =>
                                    setCatDraft((cur) => (cur ? { ...cur, image: url } : cur))
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>
                        <select
                          value={catDraft.image || '/images/products/e1.png'}
                          onChange={(e) => setCatDraft({ ...catDraft, image: e.target.value })}
                        >
                          {uploadedAssets.map((a) => (
                            <option key={a.url} value={a.url}>
                              [{a.provider === 'vercel-blob' ? 'Blob' : 'Local'}] {a.filename}
                            </option>
                          ))}
                          {STUDIO_IMAGES.map((img) => (
                            <option key={img} value={img}>
                              Studio · {img.replace('/images/products/', '')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bo-drawer-foot">
              <button type="button" className="bo-btn" onClick={() => setCatDraft(null)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                {catDraft.id ? 'Enregistrer' : 'Créer la catégorie'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
