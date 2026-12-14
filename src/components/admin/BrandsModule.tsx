'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Package,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMarketplace } from '@/components/MarketplaceContext';
import { deriveBrandPalette, slugifyBrandId, sortBrands } from '@/lib/brands';
import type { Brand } from '@/lib/types';
import type { AdminContextProps } from './AdminShell';

interface BrandDraft {
  mode: 'create' | 'edit';
  id: string;
  name: string;
  shortName: string;
  logo: string;
  cover: string;
  verb: string;
  zone: string;
  color: string;
  tagline: string;
  desc: string;
  catsText: string;
  returns: string;
  active: boolean;
  order: number;
  commits: Array<{ icon: string; title: string; subtitle: string }>;
}

const LUXURY_COLOR_PRESETS = [
  { label: 'Bordeaux', hex: '#7A3E5C' },
  { label: 'Ambre', hex: '#8A5A2B' },
  { label: 'Émeraude', hex: '#2F6B5E' },
  { label: 'Olive Bio', hex: '#4D6B2A' },
  { label: 'Bleu Nuit', hex: '#27446B' },
  { label: 'Terracotta', hex: '#A44A3F' },
  { label: 'Or Antique', hex: '#9E7840' },
  { label: 'Prune', hex: '#5D3566' },
];

function createBlankDraft(nextOrder: number): BrandDraft {
  return {
    mode: 'create',
    id: '',
    name: '',
    shortName: '',
    logo: '',
    cover: '/images/brands/essence.png',
    verb: 'Découvrir',
    zone: 'Nouvel univers',
    color: '#27446B',
    tagline: '',
    desc: '',
    catsText: 'Nouveautés, Essentiels, Coffrets',
    returns: 'Retour sous 14 jours si le produit est neuf, non ouvert et scellé.',
    active: true,
    order: nextOrder,
    commits: [
      { icon: 'sparkle', title: 'Sélection signature', subtitle: 'Qualité vérifiée par la Maison' },
      { icon: 'shield', title: 'Panier & paiement uniques', subtitle: 'Cumulable avec toutes les marques' },
      { icon: 'gift', title: 'Livraison rapide 24–72 h', subtitle: 'Emballage soigné & suivi' },
    ],
  };
}

function createDraftFromBrand(b: Brand): BrandDraft {
  return {
    mode: 'edit',
    id: b.id,
    name: b.name,
    shortName: b.shortName || b.name,
    logo: b.logo || '',
    cover: b.cover || '/images/brands/essence.png',
    verb: b.verb || 'Découvrir',
    zone: b.zone || 'Collection',
    color: b.color || '#7A3E5C',
    tagline: b.tagline || '',
    desc: b.desc || '',
    catsText: (b.cats ?? []).join(', '),
    returns: b.returns || '',
    active: b.active !== false,
    order: b.order ?? 1,
    commits:
      b.commits && b.commits.length > 0
        ? b.commits.map((c) => ({ ...c }))
        : [
            { icon: 'sparkle', title: 'Qualité signature', subtitle: 'Sélectionnée avec soin' },
            { icon: 'shield', title: 'Panier unique', subtitle: 'Un seul paiement sécurisé' },
            { icon: 'gift', title: 'Coffrets prêts à offrir', subtitle: 'Emballage élégant' },
          ],
  };
}

export function BrandsModule({
  db,
  adminFetch,
  refreshDb,
  notify,
  navigateTo,
}: AdminContextProps) {
  const { syncBrands } = useMarketplace();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [draft, setDraft] = useState<BrandDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'logo' | 'cover' | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const sortedBrands = useMemo(() => sortBrands(db.brands), [db.brands]);

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedBrands.filter((b) => {
      if (statusFilter === 'active' && b.active === false) return false;
      if (statusFilter === 'hidden' && b.active !== false) return false;
      if (!q) return true;
      return `${b.name} ${b.shortName} ${b.id} ${b.zone} ${b.verb} ${b.tagline}`
        .toLowerCase()
        .includes(q);
    });
  }, [sortedBrands, search, statusFilter]);

  const activeCount = sortedBrands.filter((b) => b.active !== false).length;

  const previewPalette = useMemo(
    () => deriveBrandPalette(draft?.color || '#27446B'),
    [draft?.color]
  );

  function openCreate() {
    setSlugTouched(false);
    setDraft(createBlankDraft(sortedBrands.length + 1));
  }

  function openEdit(brand: Brand) {
    setSlugTouched(true);
    setDraft(createDraftFromBrand(brand));
  }

  async function handleUploadImage(
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logo' | 'cover'
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !draft) return;

    setUploadingField(field);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'brands');
      fd.append('target', 'auto');

      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        asset?: { url: string; provider: string };
        error?: string;
      };
      if (!res.ok || !data.asset) {
        notify(data.error || 'Téléversement impossible.');
        return;
      }

      setDraft((prev) => (prev ? { ...prev, [field]: data.asset!.url } : null));
      notify(
        field === 'logo'
          ? 'Logo de la marque téléversé.'
          : 'Image de couverture téléversée.'
      );
    } finally {
      setUploadingField(null);
    }
  }

  async function handleSaveDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.name.trim()) {
      notify('Veuillez saisir le nom de la marque.');
      return;
    }

    setSaving(true);
    try {
      const palette = deriveBrandPalette(draft.color);
      const computedSlug =
        draft.mode === 'create'
          ? slugifyBrandId(draft.id.trim() || draft.name.trim())
          : draft.id;

      const payload = {
        id: computedSlug,
        name: draft.name.trim(),
        shortName: draft.shortName.trim() || draft.name.trim(),
        logo: draft.logo.trim(),
        cover: draft.cover.trim() || draft.logo.trim() || '/images/brands/essence.png',
        verb: draft.verb.trim() || 'Découvrir',
        zone: draft.zone.trim() || 'Collection',
        color: palette.color,
        dark: palette.dark,
        soft: palette.soft,
        bg: palette.bg,
        tagline: draft.tagline.trim(),
        desc: draft.desc.trim(),
        catsText: draft.catsText,
        returns: draft.returns.trim(),
        active: draft.active,
        order: Math.max(1, Number(draft.order) || 1),
        commits: draft.commits.filter((c) => c.title.trim()),
      };

      const res = await adminFetch('/api/brands', {
        method: draft.mode === 'create' ? 'POST' : 'PUT',
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        brand?: Brand;
        brands?: Brand[];
        error?: string;
      };

      if (!res.ok) {
        notify(data.error || 'Impossible d’enregistrer cette marque.');
        return;
      }

      if (Array.isArray(data.brands)) {
        syncBrands(data.brands);
      }
      await refreshDb();
      notify(
        draft.mode === 'create'
          ? `Marque « ${payload.name} » créée et publiée sur la boutique.`
          : `Marque « ${payload.name} » mise à jour.`
      );
      setDraft(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(brand: Brand) {
    const res = await adminFetch('/api/brands', {
      method: 'PUT',
      body: JSON.stringify({ id: brand.id, active: brand.active === false }),
    });
    const data = (await res.json().catch(() => ({}))) as { brands?: Brand[]; error?: string };
    if (res.ok) {
      if (Array.isArray(data.brands)) syncBrands(data.brands);
      await refreshDb();
      notify(
        brand.active === false
          ? `Marque « ${brand.name} » activée sur la vitrine.`
          : `Marque « ${brand.name} » masquée de la vitrine.`
      );
    } else {
      notify(data.error || 'Action impossible.');
    }
  }

  async function handleDeleteBrand(brand: Brand) {
    const prodCount = db.products.filter((p) => p.brand === brand.id).length;
    const msg =
      prodCount > 0
        ? `La marque « ${brand.name} » contient encore ${prodCount} produit(s). Supprimer la marque ET ses ${prodCount} produit(s) associés ?`
        : `Supprimer définitivement la marque « ${brand.name} » et ses catégories associées ?`;
    if (!window.confirm(msg)) return;

    const url = `/api/brands?id=${encodeURIComponent(brand.id)}${prodCount > 0 ? '&force=1' : ''}`;
    const res = await adminFetch(url, { method: 'DELETE' });
    const data = (await res.json().catch(() => ({}))) as { brands?: Brand[]; error?: string };
    if (res.ok) {
      if (Array.isArray(data.brands)) syncBrands(data.brands);
      await refreshDb();
      notify(`Marque « ${brand.name} » supprimée.`);
    } else {
      notify(data.error || 'Suppression impossible.');
    }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Top KPI strip */}
      <div className="bo-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="bo-kpi-label">Marques totales</span>
            <Store size={16} color="#B08D57" />
          </div>
          <b>{sortedBrands.length}</b>
          <div className="bo-kpi-sub">{activeCount} visibles en vitrine</div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="bo-kpi-label">Produits actifs</span>
            <Package size={16} color="#7A3E5C" />
          </div>
          <b>{db.products.filter((p) => p.active !== false).length}</b>
          <div className="bo-kpi-sub">Répartis sur {sortedBrands.length} univers</div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="bo-kpi-label">Catégories liées</span>
            <FolderOpen size={16} color="#2F6B5E" />
          </div>
          <b>{db.categories.length}</b>
          <div className="bo-kpi-sub">Créées automatiquement par marque</div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="bo-kpi-label">Menu &amp; pages dédiées</span>
            <Sparkles size={16} color="#8A5A2B" />
          </div>
          <b>100 % Live</b>
          <div className="bo-kpi-sub">En-tête, accueil, /marques/[slug]</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bo-toolbar">
        <div className="bo-toolbar-group" style={{ flex: 1 }}>
          <div className="bo-search-box" style={{ maxWidth: 340 }}>
            <Search size={14} color="#7A6F66" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une marque, zone ou slogan…"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Effacer">
                <X size={13} />
              </button>
            )}
          </div>
          <div className="bo-subtabs">
            {(
              [
                ['all', `Toutes (${sortedBrands.length})`],
                ['active', `Visibles (${activeCount})`],
                ['hidden', `Masquées (${sortedBrands.length - activeCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`bo-subtab${statusFilter === id ? ' active' : ''}`}
                onClick={() => setStatusFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="bo-btn bo-btn-primary" onClick={openCreate}>
          <Plus size={15} /> Ajouter une marque
        </button>
      </div>

      {/* Brands Grid */}
      <div className="bo-brand-mgmt-grid">
        {filteredBrands.map((brand) => {
          const prodCount = db.products.filter((p) => p.brand === brand.id).length;
          const catCount = db.categories.filter((c) => c.brand === brand.id).length;
          const isVisible = brand.active !== false;
          return (
            <article key={brand.id} className="bo-brand-mgmt-card">
              <div
                className="bo-brand-mgmt-cover"
                style={{
                  background: `linear-gradient(135deg, ${brand.dark}, ${brand.color})`,
                }}
              >
                {brand.cover && (
                  <img src={brand.cover} alt={brand.name} className="bo-brand-mgmt-cover-img" />
                )}
                <div className="bo-brand-mgmt-scrim" />
                <div className="bo-brand-mgmt-cover-top">
                  <span className={`bo-pill ${isVisible ? 'ok' : 'warn'}`}>
                    {isVisible ? (
                      <>
                        <Eye size={11} /> Visible
                      </>
                    ) : (
                      <>
                        <EyeOff size={11} /> Masquée
                      </>
                    )}
                  </span>
                  <span className="bo-brand-order-chip">Ordre #{brand.order ?? 1}</span>
                </div>

                <div className="bo-brand-mgmt-identity">
                  <span
                    className="bo-brand-mgmt-logo"
                    style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                  >
                    {brand.logo ? (
                      <img src={brand.logo} alt={`Logo ${brand.name}`} />
                    ) : (
                      <b>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <small>{brand.zone} · {brand.verb}</small>
                    <h3>{brand.name}</h3>
                    <code>/marques/{brand.id}</code>
                  </div>
                </div>
              </div>

              <div className="bo-brand-mgmt-body">
                <p className="bo-brand-mgmt-tagline">{brand.tagline || brand.desc}</p>

                <div className="bo-brand-mgmt-stats">
                  <span className="bo-brand-stat-pill">
                    <span className="bo-color-dot" style={{ background: brand.color }} />
                    {brand.color}
                  </span>
                  <span className="bo-brand-stat-pill">
                    <Package size={12} /> {prodCount} produit{prodCount > 1 ? 's' : ''}
                  </span>
                  <span className="bo-brand-stat-pill">
                    <Layers size={12} /> {catCount || brand.cats.length} catégories
                  </span>
                </div>

                <div className="bo-brand-mgmt-cats">
                  {brand.cats.slice(0, 5).map((cat) => (
                    <span key={cat} className="bo-mini-tag">
                      {cat}
                    </span>
                  ))}
                  {brand.cats.length > 5 && (
                    <span className="bo-mini-tag">+{brand.cats.length - 5}</span>
                  )}
                </div>

                <div className="bo-brand-mgmt-actions">
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm bo-btn-primary"
                    onClick={() => openEdit(brand)}
                  >
                    <Edit3 size={13} /> Modifier
                  </button>
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm"
                    onClick={() => void handleToggleActive(brand)}
                    title={isVisible ? 'Masquer de la boutique' : 'Publier sur la boutique'}
                  >
                    {isVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                    {isVisible ? 'Masquer' : 'Afficher'}
                  </button>
                  <Link
                    href={`/marques/${brand.id}`}
                    className="bo-btn bo-btn-sm"
                    target="_blank"
                    rel="noreferrer"
                    title="Ouvrir la page marque"
                  >
                    <ExternalLink size={13} /> Voir
                  </Link>
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm"
                    onClick={() => navigateTo('catalog')}
                    title="Ajouter des produits dans Catalogue"
                  >
                    <Package size={13} /> Produits
                  </button>
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm bo-btn-danger"
                    onClick={() => void handleDeleteBrand(brand)}
                    disabled={sortedBrands.length <= 1}
                    title="Supprimer cette marque"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create / Edit Drawer */}
      {draft && (
        <div className="bo-drawer-backdrop" onClick={() => setDraft(null)}>
          <aside
            className="bo-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={draft.mode === 'create' ? 'Nouvelle marque' : `Modifier ${draft.name}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bo-drawer-head">
              <div>
                <div className="eyebrow">
                  {draft.mode === 'create' ? 'Nouvel univers vitrine' : `Édition · /marques/${draft.id}`}
                </div>
                <h3>
                  {draft.mode === 'create'
                    ? 'Ajouter une nouvelle marque'
                    : `Modifier ${draft.name}`}
                </h3>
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

            <form className="bo-drawer-body" onSubmit={handleSaveDraft}>
              {/* Live Storefront Card Preview */}
              <div
                className="bo-brand-live-card"
                style={{
                  background: `linear-gradient(135deg, ${previewPalette.dark}, ${previewPalette.color})`,
                }}
              >
                {draft.cover && (
                  <img src={draft.cover} alt="" className="bo-brand-mgmt-cover-img" />
                )}
                <div className="bo-brand-mgmt-scrim" />
                <div className="bo-brand-mgmt-identity" style={{ position: 'relative', zIndex: 2 }}>
                  <span
                    className="bo-brand-mgmt-logo"
                    style={!draft.logo ? { background: previewPalette.color, color: '#fff' } : undefined}
                  >
                    {draft.logo ? (
                      <img src={draft.logo} alt="Aperçu logo" />
                    ) : (
                      <b>{(draft.shortName || draft.name || 'MK').slice(0, 2).toUpperCase()}</b>
                    )}
                  </span>
                  <div>
                    <small>{draft.zone || 'Univers'} · {draft.verb || 'Découvrir'}</small>
                    <h4 style={{ color: '#fff', margin: '2px 0', fontSize: 19 }}>
                      {draft.name || 'Nom de votre marque'}
                    </h4>
                    <span style={{ color: 'rgba(255,255,255,0.82)', fontSize: 12 }}>
                      {draft.tagline || 'Votre slogan signature apparaîtra ici.'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bo-form-grid">
                <div className="bo-field">
                  <label>Nom complet de la marque *</label>
                  <input
                    required
                    value={draft.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              name: val,
                              shortName: prev.shortName || val,
                              id:
                                prev.mode === 'create' && !slugTouched
                                  ? slugifyBrandId(val)
                                  : prev.id,
                            }
                          : null
                      );
                    }}
                    placeholder="Ex. Rak'Skin, Maison Kora, Bijoux d'Or…"
                  />
                </div>

                <div className="bo-field">
                  <label>Nom court (menu de navigation)</label>
                  <input
                    value={draft.shortName}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, shortName: e.target.value } : null))
                    }
                    placeholder="Ex. Skin, Kora, Bijoux"
                  />
                </div>

                <div className="bo-field">
                  <label>Identifiant URL (slug)</label>
                  <input
                    value={draft.id}
                    disabled={draft.mode === 'edit'}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setDraft((prev) =>
                        prev ? { ...prev, id: slugifyBrandId(e.target.value) } : null
                      );
                    }}
                    placeholder="ex. rak-skin"
                  />
                  <small className="muted" style={{ fontSize: 11 }}>
                    Page publique : /marques/{draft.id || 'mon-slug'}
                  </small>
                </div>

                <div className="bo-field">
                  <label>Ordre d&apos;affichage</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={draft.order}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, order: Number(e.target.value) } : null
                      )
                    }
                  />
                </div>

                <div className="bo-field">
                  <label>Verbe d&apos;action (ex. Se parfumer, Prendre soin)</label>
                  <input
                    value={draft.verb}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, verb: e.target.value } : null))
                    }
                    placeholder="Ex. Sublimer sa peau"
                  />
                </div>

                <div className="bo-field">
                  <label>Univers / Zone (ex. La peau, La maison)</label>
                  <input
                    value={draft.zone}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, zone: e.target.value } : null))
                    }
                    placeholder="Ex. Le visage & corps"
                  />
                </div>

                {/* Color Signature */}
                <div className="bo-field full">
                  <label>
                    <Palette size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    Couleur signature (palette auto-générée)
                  </label>
                  <div className="bo-color-picker-row">
                    <input
                      type="color"
                      value={draft.color}
                      onChange={(e) =>
                        setDraft((prev) => (prev ? { ...prev, color: e.target.value } : null))
                      }
                      className="bo-color-native"
                      aria-label="Choisir une couleur"
                    />
                    <input
                      value={draft.color}
                      onChange={(e) =>
                        setDraft((prev) => (prev ? { ...prev, color: e.target.value } : null))
                      }
                      style={{ maxWidth: 120 }}
                    />
                    <div className="bo-color-swatches">
                      {LUXURY_COLOR_PRESETS.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          className={`bo-swatch-btn${draft.color.toUpperCase() === sw.hex ? ' is-active' : ''}`}
                          style={{ background: sw.hex }}
                          title={sw.label}
                          onClick={() =>
                            setDraft((prev) => (prev ? { ...prev, color: sw.hex } : null))
                          }
                        >
                          {draft.color.toUpperCase() === sw.hex && <Check size={11} color="#fff" />}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Logo Upload */}
                <div className="bo-field full">
                  <label>Logo de la marque (PNG, JPG, WEBP)</label>
                  <div className="bo-upload-box">
                    {draft.logo ? (
                      <img
                        src={draft.logo}
                        alt="Logo"
                        className="bo-upload-preview"
                        style={{ objectFit: 'contain', padding: 4 }}
                      />
                    ) : (
                      <div
                        className="bo-upload-preview"
                        style={{
                          display: 'grid',
                          placeItems: 'center',
                          color: 'var(--muted)',
                        }}
                      >
                        <ImageIcon size={22} />
                      </div>
                    )}
                    <div className="bo-upload-controls">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                        style={{ display: 'none' }}
                        onChange={(e) => void handleUploadImage(e, 'logo')}
                      />
                      <div className="bo-upload-row">
                        <button
                          type="button"
                          className="bo-btn bo-btn-sm bo-btn-primary"
                          disabled={uploadingField !== null}
                          onClick={() => logoInputRef.current?.click()}
                        >
                          {uploadingField === 'logo' ? (
                            <RefreshCw size={13} className="spin" />
                          ) : (
                            <Upload size={13} />
                          )}
                          Importer le logo
                        </button>
                        {draft.logo && (
                          <button
                            type="button"
                            className="bo-btn bo-btn-sm bo-btn-danger"
                            onClick={() =>
                              setDraft((prev) => (prev ? { ...prev, logo: '' } : null))
                            }
                          >
                            <Trash2 size={13} /> Retirer
                          </button>
                        )}
                      </div>
                      <input
                        value={draft.logo}
                        onChange={(e) =>
                          setDraft((prev) => (prev ? { ...prev, logo: e.target.value } : null))
                        }
                        placeholder="URL du logo ou importer un fichier local / Vercel Blob"
                      />
                    </div>
                  </div>
                </div>

                {/* Cover Upload */}
                <div className="bo-field full">
                  <label>Image de couverture (bannière &amp; carte d&apos;accueil)</label>
                  <div className="bo-upload-box">
                    <img
                      src={draft.cover || '/images/brands/essence.png'}
                      alt="Couverture"
                      className="bo-upload-preview"
                    />
                    <div className="bo-upload-controls">
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                        style={{ display: 'none' }}
                        onChange={(e) => void handleUploadImage(e, 'cover')}
                      />
                      <div className="bo-upload-row">
                        <button
                          type="button"
                          className="bo-btn bo-btn-sm"
                          disabled={uploadingField !== null}
                          onClick={() => coverInputRef.current?.click()}
                        >
                          {uploadingField === 'cover' ? (
                            <RefreshCw size={13} className="spin" />
                          ) : (
                            <Upload size={13} />
                          )}
                          Importer une couverture
                        </button>
                      </div>
                      <input
                        value={draft.cover}
                        onChange={(e) =>
                          setDraft((prev) => (prev ? { ...prev, cover: e.target.value } : null))
                        }
                        placeholder="/images/brands/essence.png ou https://…"
                      />
                    </div>
                  </div>
                </div>

                <div className="bo-field full">
                  <label>Slogan (tagline)</label>
                  <input
                    value={draft.tagline}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, tagline: e.target.value } : null))
                    }
                    placeholder="Ex. Des soins naturels formulés pour l’éclat quotidien."
                  />
                </div>

                <div className="bo-field full">
                  <label>Description éditoriale</label>
                  <textarea
                    rows={3}
                    value={draft.desc}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, desc: e.target.value } : null))
                    }
                    placeholder="Présentez le savoir-faire, les produits phares et l’univers de cette marque…"
                  />
                </div>

                <div className="bo-field full">
                  <label>Catégories initiales (séparées par des virgules)</label>
                  <input
                    value={draft.catsText}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, catsText: e.target.value } : null))
                    }
                    placeholder="Ex. Sérums, Crèmes visage, Huiles corps, Coffrets"
                  />
                  <small className="muted" style={{ fontSize: 11 }}>
                    À la création, chaque catégorie est aussi ajoutée automatiquement dans Catalogue → Catégories.
                  </small>
                </div>

                <div className="bo-field full">
                  <label>Politique de retour spécifique</label>
                  <input
                    value={draft.returns}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, returns: e.target.value } : null))
                    }
                    placeholder="Ex. Retour sous 14 jours si produit non ouvert et scellé."
                  />
                </div>
              </div>

              <label className="bo-toggle-row" style={{ marginTop: 14 }}>
                <div>
                  <b>Afficher cette marque sur la boutique publique</b>
                  <small className="muted">
                    Apparaît dans le menu d&apos;en-tête, la page d&apos;accueil, le pied de page et les filtres
                  </small>
                </div>
                <span className="bo-toggle-switch">
                  <input
                    type="checkbox"
                    checked={draft.active}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, active: e.target.checked } : null))
                    }
                  />
                  <span className="bo-toggle-slider" />
                </span>
              </label>

              <div className="bo-drawer-foot" style={{ marginTop: 18, padding: '14px 0 0' }}>
                <button
                  type="button"
                  className="bo-btn"
                  onClick={() => setDraft(null)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="bo-btn bo-btn-primary"
                  disabled={saving}
                >
                  {saving ? <RefreshCw size={14} className="spin" /> : <Save size={14} />}
                  {draft.mode === 'create' ? 'Créer la marque' : 'Enregistrer les modifications'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
